import { AllowEnum, AvailabilityEnum } from "../../common/enums/post.enume";
import { IGoogleUser, IUser } from "../../DB/model/user.model";
import authRes, { postRepository } from "./post.res";
import {CompareHash, Hash} from "../../common/hash/hash";
import { AppError } from "../../common/utills/globalError";
import {randomUUID} from "crypto";
import jwt from "jsonwebtoken";
import { ACCESS_TOKEN_SECRET, REFRESH_TOKEN_SECRET } from "../../config/config";
import redis from "../../DB/redis.connection";
import { generateOtp, sendEmail } from "../../common/sendEmail/sendEmail";
import eventEmaitter from "../../common/sendEmail/event";
import { providerEnum, RoleEnum } from "../../common/enums/enums";
import { Types } from "mongoose";
import { S3Service } from "../../DB/s3.service";
import RedisService from "../../DB/redis.connection"
import notificationService from "../../DB/notification.service";
import { CommentRepository } from "../comment/comment.res";
class authService {
    private readonly _commentrepo= new CommentRepository();

    constructor() { }
    private readonly S3service = new S3Service();
    createPost = async ({
        content,
        allowComment,
        availability,
        tags,
        userId,
        files
    }: {
        content: string;
        allowComment: AllowEnum;
        availability: AvailabilityEnum;
        tags?: string[];
        userId: Types.ObjectId;
        files?: Express.Multer.File[];
    }) => {

        let fcmTokens: string[] = [];
        let mentions: Types.ObjectId[] = [];

        // 1- Check Tags
        if (tags?.length) {

            const users = await authRes.find({
                filter: {
                    _id: { $in: tags }
                }
            });

            if (users.length !== tags.length) {
                throw new AppError("some of id tags not exist");
            }

            for (const user of users) {

                if (user._id.toString() === userId.toString()) {
                    throw new AppError("you can not tag to your self");
                }

                const tokens = await RedisService.getFCMs(user._id);

                fcmTokens.push(...tokens);

                mentions.push(user._id);
            }
        }

        // 2- Create Folder
        const folderId = randomUUID();

        let keys: string[] = [];

        // 3- Upload Files
        if (files?.length) {

            keys = await S3Service.uploadFiles({
                files,
                path: `users/${userId}/posts/${folderId}`
                
            });
        }

        try {

            // 4- Save Post
            const post = await authRes.createUser({
                content,
                allowComment:AllowEnum.allow,
                availability:AvailabilityEnum.available,
                tags: mentions,
                createdBy: userId,
                folderId,
                attachments: keys
            });

            if (!post) {
                throw new AppError("failed to create post");
            }

            if (fcmTokens.length) {
                await notificationService.sendNotifications({
                    tokens: fcmTokens,
                    data: {
                    title: "New Notification",
                    body: "You have a new notification"
                }
                });
            }

            return post;

        } catch (error) {

            // Delete uploaded files if database operation fails
            if (keys.length) {
                await S3Service.deleteFiles(keys);
            }

            throw error;
        }
    };

    

    updatePost= async ({
        content,
        allowComment,
        availability,
        tags,
        userId,
        files,
        removeTags,
        removeFiles,
        postId
    }: {
        content: string;
        allowComment: AllowEnum;
        availability: AvailabilityEnum;
        tags?: string[];
        userId: Types.ObjectId;
        files?: Express.Multer.File[];
        removeTags:string[],
        removeFiles:string[],
        postId:string
    }) => {
        const post = await authRes.findOne({
            filter: {
                _id: postId,
                createdBy: userId
            }
        });
        if (!post) {
                throw new AppError("failed to create post",404);
            }
        if(removeFiles?.length){
            const validFiles=post.attachments.filter((file:string)=>{
                return !removeFiles.includes(file)
            })
            if (!validFiles.length){ throw new AppError("you can find the file to remove",404)}
            await S3Service.deleteFiles(removeFiles)
            post.attachments=post.attachments.filter((key:string)=>{
                return !removeFiles.includes(key)
            })
        const updateTags= new Set (post.tags?.map(id=>id.toString()))
        removeTags?.forEach((e:string)=>{
            updateTags.delete(e)
        })
        let fcmTokens: string[] = [];

        // 1- Check Tags
        if (tags?.length) {

            const users = await authRes.find({
                filter: {
                    _id: { $in: tags }
                }
            });

            if (users.length !== tags.length) {
                throw new AppError("some of id tags not exist");
            }

            for (const user of users) {

                if (user._id.toString() === userId.toString()) {
                    throw new AppError("you can not tag to your self");
                }

                const tokens = await RedisService.getFCMs(user._id);

                fcmTokens.push(...tokens);

                updateTags.add(user._id.toString());
            }
        }
        post.tags=[...updateTags].map(id=>Types.ObjectId.createFromHexString(id))


        let keys: string[] = [];

        // 3- Upload Files
        if (files?.length) {

            keys = await S3Service.uploadFiles({
                files,
                path: `users/${userId}/posts/${post.folderId}`
            });
            post.attachments.push(...keys)
        }

        try {
            if(content!=undefined){
                post.content=content
            }
            if(availability!=undefined){
                post.availability = availability;
            }if(allowComment!=undefined){
                post.allowComment=allowComment ;
            }

            if (fcmTokens.length) {
                await notificationService.sendNotifications({
                    tokens: fcmTokens,
                    data: {
                    title: "New Notification",
                    body: "You have a new notification"
                }
                });
            }

            return post;

        } catch (error) {

            // Delete uploaded files if database operation fails
            if (keys.length) {
                await S3Service.deleteFiles(keys);
            }

            throw error;
        }
    };
    
}

    getPosts = async ({
        userId,
        page = 1,
        limit = 10,
        frinds
    }:{
        userId: Types.ObjectId,
        page?: number,
        limit?: number
        frinds?:Types.ObjectId[]
    }) => {
        return await authRes.paginate({
            page,
            limit,
            search: {
                $or:[
                    {availability:AvailabilityEnum.public},
                    {availability:AvailabilityEnum.onlyMe,createdBy:userId},
                    {availability:AvailabilityEnum.friends,createdBy:{$in:[...frinds!,userId]}}
                ]
                
            },
            populate: [
        {
            path: "comments",
            match: { commendid: { $exists: true } },
            populate: {
                path: "replies",
            }
        }
    ]
        });
    };

    likePost = async ({
    postId,
    userId,
    friends,
    flag
}: {
    postId: string,
    userId: Types.ObjectId,
    friends: Types.ObjectId[],
    flag?: string
}) => {

    let updateQuery: any = {
        $addToSet: { likes: userId }
    }

    if (flag === "disLike") {
        updateQuery = {
            $pull: { likes: userId }
        }
    }

    const post = await authRes.findOneAndUpdate({
        filter: {
            _id: postId,
            $or: [
                {
                    availability: AvailabilityEnum.public
                },
                {
                    availability: AvailabilityEnum.onlyMe,
                    createdBy: userId
                },
                {
                    availability: AvailabilityEnum.friends,
                    createdBy: {
                        $in: [...friends, userId]
                    }
                },
                {
                    tags: { $in: [userId] }
                }
            ]
        },
        update: updateQuery
    })

    return {
        data: post,
        statusCode: 200
    }
}
    getPostById = async ({
    postId,
    userId
    }: {
    postId: string,
    userId: Types.ObjectId
    }) => {

    return await authRes.findOne({
        filter: {
            _id: postId,
            createdBy: userId
        }
    });

};
    deletePost = async ({
    postId,
    userId
    }: {
    postId: string,
    userId: Types.ObjectId
    }) => {
        const post = await authRes.deleteOne({
            filter: {
                _id: postId,
                createdBy: userId
            }
        });

}
}
export default new authService();
