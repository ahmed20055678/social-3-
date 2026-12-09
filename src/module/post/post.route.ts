import { Router } from "express";
import authcontroller from "./post.controller";
import { Validation } from "../../common/middelware/validation";
import { createPostSchema, updatePostSchema } from "./valdition";
import { authentication } from "../../common/authentication/auth";
import { multer_cloud } from "../../common/middelware/multer.cloud";
import commentRouter from "../comment/comment.route";
const authRouter = Router();
authRouter.use("/:postId/comment",commentRouter)
authRouter.post(
    "/creat-post",
    authentication,
    multer_cloud({}).array("attachments"),
    Validation(createPostSchema),
    authcontroller.createPost
);

authRouter.patch(
    "/update-post/:postId",
    authentication,
    multer_cloud({}).array("attachments"),
    Validation(updatePostSchema),
    authcontroller.updatePost
);
authRouter.get(
    "/get-posts",
    authentication,
    authcontroller.getPosts
);
authRouter.get(
    "/get-post/:postId",
    authentication,
    authcontroller.getPostById
);
authRouter.delete(
    "/delete-post/:postId",
    authentication,
    authcontroller.deletePost
);
authRouter.post(
    "/like-post/:postId",
    authentication,
    authcontroller.likePost
);
export default authRouter;