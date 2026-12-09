
import CommentModel, { IComment } from "../../DB/model/comment.model";

import Repository from "../../DB/repository/repository";

export class CommentRepository extends Repository<IComment> {

    constructor() {
        super( CommentModel);
    }

    findUserByEmail = async (
    email: string,
    options?: { isConfirmed?: boolean }
) => {
    return await this.findOne({
        filter: {
            email,
            ...(options?.isConfirmed !== undefined && {
                isConfirmed: options.isConfirmed
            })
        }
    });
}
    createUser = async (data: IComment) => {
        return await this.create(data);
    }

    findUserById = async (id: string) => {
        return await this.findById({ id });
    }

    updateUser = async (id: string, updateQuery: Partial<IComment>) => {
        return await this.findByIdAndUpdate({
            id,
            update: { $set: updateQuery }
        });
    }

    updateUserByEmail = async (email: string, value: Partial<IComment>) => {
        return await this.findOneAndUpdate({
            filter: { email },
            update: { $set: value }
        });
    }
}


export default new CommentRepository();
