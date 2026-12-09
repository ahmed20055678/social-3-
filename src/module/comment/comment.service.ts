import { AllowEnum, AvailabilityEnum } from "../../common/enums/post.enume";
import { IGoogleUser, IUser } from "../../DB/model/user.model";
import authRes, { CommentRepository } from "./comment.res";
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
import PostModel from "../../DB/model/post.model";
import { postRepository } from "../post/post.res";

class CommentService {
    private readonly _postrepo= new postRepository();

    // 1. Create Comment
    createComment = async ({
        content,
        postId,
        tags,
        userId,
        files
    }: {
        content: string;
        postId: Types.ObjectId;
        tags?: string[];
        userId: Types.ObjectId;
        files?: Express.Multer.File[];
    }) => {

        let fcmTokens: string[] = [];
        let mentions: Types.ObjectId[] = [];

        // 1- Check Post
        const post = await authRes.findOne({
            filter: {
                _id: postId,
                allowComment: AllowEnum.allow
            }
        });

        if (!post) {
            throw new AppError("post not found or comments are not allowed");
        }

        // 2- Check Tags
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

        // 3- Create Folder
        const folderId = randomUUID();

        let keys: string[] = [];

        // 4- Upload Files
        if (files?.length) {

            keys = await this.s3Service.uploadFiles({
                files,
                path: `users/${userId}/comments/${folderId}`
            }) as string[];
        }

        try {

            // 5- Save Comment
            const comment = await authRes.create({
                content,
                tags: mentions,
                createdBy: userId,
                postId: postId,
                folderId,
                attachments: keys
            });

            if (!comment) {
                throw new AppError("failed to create comment");
            }

            // 6- Send Notifications
            if (fcmTokens.length) {

                await notificationService.sendNotifications({
                    tokens: fcmTokens,
                    data: {
                        title: "New Notification",
                        body: "You have been mentioned in a comment"
                    }
                });
            }

            return comment;

        } catch (error) {

            // Delete uploaded files if database operation fails
            if (keys.length) {
                await this.s3Service.deleteFiles(keys);
            }

            throw error;
        }
    };
    s3Service: any;
    replyComment = async ({
        content,
        postId,
        tags,
        userId,
        files,
        commentId,
        frinds
    }: {
        content: string;
        postId: Types.ObjectId;
        tags?: string[];
        userId: Types.ObjectId;
        files?: Express.Multer.File[];
        commentId: string;
        frinds: Types.ObjectId[];
    }) => {

        let fcmTokens: string[] = [];
        let mentions: Types.ObjectId[] = [];

        // 1- Check Post
        const comment = await authRes.findOne({
            filter: {
                _id: new Types.ObjectId(commentId),
                
            },
            options: {
                populate: [
                    {
                        path:"postId",
                        match: {
                            _id:new Types.ObjectId(postId),
                            $or:[
                                                {availability:AvailabilityEnum.public},
                                                {availability:AvailabilityEnum.onlyMe,createdBy:userId},
                                                {availability:AvailabilityEnum.friends,createdBy:{$in:[...frinds!,userId]}}
                                            ]
                        }
                    }
                ]
            }
        });

        if (!comment?.postId) {
            throw new AppError("post not found or comments are not allowed");
        }

        // 2- Check Tags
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

        // 3- Create Folder
        const folderId = randomUUID();

        let keys: string[] = [];

        // 4- Upload Files
        if (files?.length) {

            keys = await this.s3Service.uploadFiles({
                files,
                path: `users/${userId}/comments/${folderId}`
            }) as string[];
        }

        try {

            // 5- Save Comment
            const comment = await authRes.create({
                content,
                tags: mentions,
                createdBy: userId,
                postId: postId,
                folderId,
                attachments: keys
            });

            if (!comment) {
                throw new AppError("failed to create comment");
            }

            // 6- Send Notifications
            if (fcmTokens.length) {

                await notificationService.sendNotifications({
                    tokens: fcmTokens,
                    data: {
                        title: "New Notification",
                        body: "You have been mentioned in a comment"
                    }
                });
            }

            return comment;

        } catch (error) {

            // Delete uploaded files if database operation fails
            if (keys.length) {
                await this.s3Service.deleteFiles(keys);
            }

            throw error;
        }
    };




    // 2. Get Post Comments
    getPostComments = async ({
        postId
    }: {
        postId: string;
    }) => {

        const post = await authRes.findById({id: postId});

        if (!post) {
            throw new AppError("Post not found", 404);
        }

        return await authRes.find({
            filter: { postId }
        });
    };


    // 3. Get Single Comment
    getSingleComment = async ({
        commentId
    }: {
        commentId: string;
    }) => {

        const comment = await authRes.findOne({
            filter: { _id: commentId }
        });

        if (!comment) {
            throw new AppError("Comment not found", 404);
        }

        return comment;
    };


    // 4. Update Comment
    updateComment = async ({
        commentId,
        userId,
        content
    }: {
        commentId: string;
        userId: Types.ObjectId;
        content: string;
    }) => {

        const comment = await authRes.findOneAndUpdate(
            {
                filter: {
                    _id: commentId,
                    createdBy: userId
                },
                update: {
                    $set: { content }
                }
            }
        );

        if (!comment) {
            throw new AppError(
                "Comment not found or you are not the owner",
                403
            );
        }

        return comment;
    };


    // 5. Delete Comment
    deleteComment = async ({
        commentId,
        userId
    }: {
        commentId: string;
        userId: Types.ObjectId;
    }) => {

        const comment = await authRes.findOne({
            filter: { _id: commentId }
        });

        if (!comment) {
            throw new AppError("Comment not found", 404);
        }

        // Check comment owner OR post owner
        const post = await authRes.findById({ id: comment.postId });

        if (!post) {
            throw new AppError("Post not found", 404);
        }

        const isCommentOwner =
            comment.createdBy.toString() === userId.toString();

        const isPostOwner =
            post.createdBy.toString() === userId.toString();

        if (!isCommentOwner && !isPostOwner) {
            throw new AppError(
                "You are not allowed to delete this comment",
                403
            );
        }

        await authRes.deleteOne({
            filter: { _id: commentId }
        });

        return {
            message: "Comment deleted successfully"
        };
    };
}

export default new CommentService();

