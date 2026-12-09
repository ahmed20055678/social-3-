import { Request, Response, NextFunction } from "express";
import { successResponse } from "../../common/utills/send.Response";
import notificationService from "../../DB/notification.service";

import { Types } from "mongoose";
import { AppError } from "../../common/utills/globalError";
import postService from "./post.service";
import { S3Service } from "../../DB/s3.service";
import RedisService from "../../DB/redis.connection"
import authRes from "../auth/auth.res";
import { string } from "zod";

    


class PostController {
    createPost = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {

            const { content, allowComment, availability, tags } = req.body;

            const post = await postService.createPost({
                content,
                allowComment,
                availability,
                tags,
                userId: req.user._id,
                files: req.files as Express.Multer.File[]
            });

            return post;
        }
    );
    
    updatePost = successResponse(
        async (req: Request, res: Response, next: NextFunction) => {

            const { content, allowComment, availability, tags,removeTags,removeFiles } = req.body;
            const postId = req.params.postId;
            if (typeof postId !== "string") {
                throw new Error("Invalid post ID");
            }
            
            const post = await postService.updatePost({
                content,
                allowComment,
                availability,
                tags,
                removeTags ,
                removeFiles,
                userId: req.user._id,
                postId
            });
            post?.save()

            return post;
        }
    );
    getPosts=successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const {frinds}=req.user.friends
            const {userId}=req.user.userId
            const {page=1,limit=2}=req.query
            const {data,meta}=await postService.getPosts({frinds,userId,page:Number(page),limit:Number(limit)})
            return {data,meta};
        }
    )
    likePost=successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const postId=req.params.postId
            if(typeof postId!=="string"){
                throw new Error("Invalid post ID");
            }
            const {userId}=req.user.userId
            const flag = typeof req.query.flag === "string" ? req.query.flag : undefined
            const {friends}=req.user.friends

            const post=await postService.likePost({postId,userId,flag,friends})
            return post;
        }
    )

    getPostById=successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const postId=req.params.postId
            if(typeof postId!=="string"){
                throw new Error("Invalid post ID");
            }
            const {userId}=req.user.userId
            const post=await postService.getPostById({postId,userId})
            return post;
        })
    deletePost=successResponse(
        async (req: Request, res: Response, next: NextFunction) => {
            const postId=req.params.postId
            if(typeof postId!=="string"){
                throw new Error("Invalid post ID");
            }
            const {userId}=req.user.userId
            const post=await postService.deletePost({postId,userId})
            return post;
        })
}



export default new PostController();



