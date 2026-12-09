
import { object, z } from "zod";

import { AllowEnum, AvailabilityEnum,OnModelEnum } from "../../common/enums/post.enume";
import {generalRules} from "../../common/middelware/gen.rule"

export const createCommentSchema = {
    body: z.strictObject({
        content: z.string().trim().optional(),
        attachments: z.array(generalRules.file).optional(),
        tags: z.array(generalRules.id).optional(),
        allowComment: z.enum(AllowEnum).default(AllowEnum.allow),
        availability: z.enum(AvailabilityEnum).default(AvailabilityEnum.available),
        postId: z.string().regex(/^[0-9a-fA-F]{24}$/),
        refId: generalRules.id,
        onmodel: z.enum(Object.values(OnModelEnum))
    }).superRefine((args, ctx) => {
        if (!args.content && !args.attachments?.length) {
            ctx.addIssue({
                code: "custom",
                message: "content is required",
                path: ["content"]
            });
        }

        if (args.tags?.length) {
            const uniqueTags = new Set(args.tags);

            if (uniqueTags.size !== args.tags.length) {
                ctx.addIssue({
                    code: "custom",
                    message: "Duplicate tags",
                    path: ["tags"]
                });
            }
        }
    })
};

export const updateCommentSchema = {
    body: z.object({
        content: z.string()
            .trim()
            .min(1)
            .max(1000)
    }),

    params: z.object({
        commentId: z.string()
            .regex(/^[0-9a-fA-F]{24}$/)
    })
};

export const getCommentSchema = {
    params: z.object({
        commentId: z.string()
            .regex(/^[0-9a-fA-F]{24}$/)
    })
};

export const getPostCommentsSchema = {
    params: z.object({
        postId: z.string()
            .regex(/^[0-9a-fA-F]{24}$/)
    })
};

export const deleteCommentSchema = {
    params: z.object({
        commentId: z.string()
            .regex(/^[0-9a-fA-F]{24}$/)
    })
};
