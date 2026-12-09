
import { z } from "zod";
import { Types } from "mongoose";

export const generalRules = {
    email: z.string().email(),

    password: z.string(),

    file: z.object({
        fieldname: z.string(),
        originalname: z.string(),
        encoding: z.string(),
        mimetype: z.string(),
        path: z.string().optional(),
        destination: z.string().optional(),
        filename: z.string().optional(),
        size: z.number()
    }),

    id: z.string().refine(
        (value) => Types.ObjectId.isValid(value),
        { message: "invalid id" }
    )
};
