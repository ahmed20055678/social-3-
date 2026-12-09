
import { Request, Response, NextFunction } from "express";

export const successResponse = (fn: Function) => {
    return async (req: Request, res: Response, next: NextFunction) => {
        const { message = "done", data = undefined, statusCode = 200,meta=undefined } = await fn(req, res, next);

        if (res.headersSent) return;

        return res.status(statusCode).json({ message, data, meta });
    };
};