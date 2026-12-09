import express, { NextFunction, Request, Response } from "express";
import { PORT } from "./config/config";
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";
import { GlobalErrorHandling } from "./common/utills/globalError";
import authRouter from "./module/auth/auth.route";
import ConnectionDB from "./DB/connection";
import RedisService from "./DB/redis.connection";
import { S3Service } from "./DB/s3.service";
import { pipeline } from "stream";
import NotificationService from "./DB/notification.service";
const {
  GraphQLSchema,
  GraphQLObjectType,
  GraphQLString,
  GraphQLInt,
  GraphQLNonNull,
  GraphQLList,
  GraphQLBoolean,
  GraphQLDateTime,
} = require("graphql");
const { UserRepository } = require("./module/auth/auth.res");
const { createHandler } = require("graphql-http/lib/use/express");

const Limiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  limit: 20,
  message: {
    message: "Too many requests",
  },
});

const app = express();
ConnectionDB();
RedisService.connect();
app.use(express.json());
app.use(Limiter);
app.use(helmet());
app.use(cors());
app.use("/auth", authRouter);
app.use("/post", authRouter);
app.get("/upload", async (req: Request, res: Response, next: NextFunction) => {
  const { folderName } = req.query as { folderName: string };

  const { Contents } = await new S3Service().getFiles(folderName);
  const result = Contents?.map((file) => {
    return {
      Key: file.Key,
    };
  });
  res.status(200).json({ result });
});

app.delete(
  "/upload",
  async (req: Request, res: Response, next: NextFunction) => {
    const { Key } = req.query as { Key: string };

    const data = await new S3Service().deleteFile(Key);

    res.status(200).json({ data });
  },
);

app.delete(
  "/delete",
  async (req: Request, res: Response, next: NextFunction) => {
    const { Keys } = req.body as { Keys: string[] };

    const data = await new S3Service().deleteFiles(Keys);

    res.status(200).json({ data });
  },
);

app.get(
  "/upload/pre-signed/*path",
  async (req: Request, res: Response, next: NextFunction) => {
    const { path } = req.params as { path: string[] };
    const Key = path.join("/");
    const { download } = req.query as { download?: string };

    const result = await new S3Service().getSignedUrl(
      Key,
      download === "download" ? 1 : undefined,
    );
    res.status(200).json({ url: result });
  },
);

app.get(
  "/upload/*path",
  async (req: Request, res: Response, next: NextFunction) => {
    const { path } = req.params as { path: string[] };
    const Key = path.join("/");
    const { download } = req.query;

    const result = await new S3Service().getFile(Key);
    const stream = result.Body as NodeJS.ReadableStream;

    res.setHeader("Content-type", result.ContentType!);
    res.setHeader("cross-origin-resource-policy", "cross-origin");
    if (download && download === "true") {
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="${path.pop()}"`,
      );
    }
    pipeline(stream, res, (err) => {
      if (err) next(err);
    });
  },
);
app.post(
  "/send-notification",
  async (req: Request, res: Response, next: NextFunction) => {
    console.log(req.body);
    await NotificationService.sendNotification({
      token: req.body.token,
      data: {
        title: "hi hi hi",
        body: "hi ahmed",
      },
    });
  },
);

const users = [
  {
    id: 1,
    name: "Ahmed",
    age: 25,
    gender: "male",
  },
  {
    id: 2,
    name: "Ali",
    age: 22,
    gender: "male",
  },
  {
    id: 3,
    name: "Sara",
    age: 20,
    gender: "female",
  },
];

// User Type
const userType = new GraphQLObjectType({
  name: "User",
  fields: {
    id: { type: GraphQLInt },
    name: { type: GraphQLString },
    age: { type: GraphQLInt },
    gender: { type: GraphQLString },
  },
});
const notificationType = new GraphQLObjectType({
  name: "Notification",
  fields: {
    notification_id: { type: GraphQLInt },
    recipient_id: { type: GraphQLInt },
    sender_id: { type: GraphQLInt },
    type: { type: GraphQLString },
    target_id: { type: GraphQLInt },
    is_read: { type: GraphQLBoolean },
    created_at: { type: GraphQLDateTime },
  },
});
// Schema
const schema = new GraphQLSchema({
  query: new GraphQLObjectType({
    name: "Query",

    fields: {
      // Hello
      hello: {
        type: new GraphQLNonNull(GraphQLString),
        resolve: () => {
          return "hello";
        },
      },

      // Get Single User
      getUser: {
        type: userType,

        args: {
          id: {
            type: new GraphQLNonNull(GraphQLInt),
          },
        },

        resolve: (_parent: unknown, args: { id: number }) => {
          const { id } = args;

          return users.find((user) => user.id === id);
        },
      },

      // Get All Users
      getUsers: {
        type: new GraphQLList(userType),

        resolve: () => {
          return;
        },
      },
    },
  }),
});

// GraphQL Route
app.all("/graphql", createHandler({ schema }));
const newSchema = new GraphQLSchema({
  query: new GraphQLObjectType({
    name: "Query",
    fields: {
      getNotification: {
        type: new GraphQLList(notificationType),

        args: {
          notification_id: { type: GraphQLInt },
          recipient_id: { type: GraphQLInt },
          sender_id: { type: GraphQLInt },
          is_read: { type: GraphQLBoolean },
          type: { type: GraphQLString },
          target_id: { type: GraphQLInt },
        },

        resolve: async (
          _parent: unknown,
          args: {
            notification_id?: number;
            recipient_id?: number;
            sender_id?: number;
            is_read?: boolean;
            type?: string;
            target_id?: number;
          },
        ) => {
          const filter: any = {};

          if (args.notification_id)
            filter.notification_id = args.notification_id;

          if (args.recipient_id) filter.recipient_id = args.recipient_id;

          if (args.sender_id) filter.sender_id = args.sender_id;

          if (args.is_read !== undefined) filter.is_read = args.is_read;

          if (args.type) filter.type = args.type;

          if (args.target_id) filter.target_id = args.target_id;

          return await UserRepository.find(filter);
        },
      },
    },
  }),
});
app.all("/graphql", createHandler({ newSchema }));
app.use(GlobalErrorHandling);
app.listen(PORT, () => {
  console.log(`Server Running on port ${PORT}`);
});
