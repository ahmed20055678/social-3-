import { Request, Response, NextFunction } from "express";
import { successResponse } from "../../common/utills/send.Response";
import notificationService from "../../DB/notification.service";

import { Types } from "mongoose";
import { AppError } from "../../common/utills/globalError";
import commentService from "./comment.service";
import { S3Service } from "../../DB/s3.service";
import RedisService from "../../DB/redis.connection"
import authRes from "../auth/auth.res";
import { string } from "zod";

    


class CommentController {

    createComment = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {

            const { content, postId } = req.body;

            const comment = await commentService.createComment({
                content,
                postId,
                userId: req.user._id
            });

            return {
                message: "Comment created successfully",
                data: comment,
                statusCode: 201
            };
        }
    );

    replyComment = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const {frinds}=req.user.friends
            const { content, postId } = req.body;
            const commentId = req.params.commentId;
            if(typeof commentId!=="string"){
                throw new Error("Invalid comment ID");
            }

            const comment = await commentService.replyComment({
                content,
                postId,
                commentId,
                userId: req.user._id,
                frinds
            });

            return {
                message: "Comment created successfully",
                data: comment,
                statusCode: 201
            };
        }
    );

    getPostComments = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const postId = req.params.postId;
            if(typeof postId!=="string"){
                throw new Error("Invalid post ID");
            }
            const comments = await commentService.getPostComments({
                postId
            });

            return {
                message: "Comments fetched successfully",
                data: comments
            };
        }
    );


    getSingleComment = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const commentId = req.params.commentId;
            if(typeof commentId!=="string"){
                throw new Error("Invalid comment ID");
            }
            const comment = await commentService.getSingleComment({
                commentId
            });

            return {
                message: "Comment fetched successfully",
                data: comment
            };
        }
    );


    updateComment = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {

            const { content } = req.body;
            const commentId = req.params.commentId;
            if(typeof commentId!=="string"){
                throw new Error("Invalid comment ID");
            }
            const comment = await commentService.updateComment({
                commentId,
                content,
                userId: req.user._id
            });

            return {
                message: "Comment updated successfully",
                data: comment
            };
        }
    );


    deleteComment = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const commentId = req.params.commentId;
            if(typeof commentId!=="string"){
                throw new Error("Invalid comment ID");
            }
            const result = await commentService.deleteComment({
                commentId,
                userId: req.user._id
            });

            return {
                message: result.message,
                data: null
            };
        }
    );
}

export default new CommentController();





