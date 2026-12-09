
import PostModel, { IPost } from "../../DB/model/post.model";

import Repository from "../../DB/repository/repository";

export class postRepository extends Repository<IPost> {

    constructor() {
        super(PostModel);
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
    createUser = async (data: IPost) => {
        return await this.create(data);
    }

    findUserById = async (id: string) => {
        return await this.findById({ id });
    }

    updateUser = async (id: string, updateQuery: Partial<IPost>) => {
        return await this.findByIdAndUpdate({
            id,
            update: { $set: updateQuery }
        });
    }

    updateUserByEmail = async (email: string, value: Partial<IPost>) => {
        return await this.findOneAndUpdate({
            filter: { email },
            update: { $set: value }
        });
    }
}


export default new postRepository();
