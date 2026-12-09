
import { Model, QueryFilter, QueryOptions, UpdateQuery } from "mongoose";

class Repository<T> {
    constructor(private readonly model: Model<T>) { }

    findOne = async ({ filter, options = {} }: {
        filter: QueryFilter<T>,
        options?: QueryOptions<T>
    }) => {
        return await this.model.findOne(filter, null, options);
    }

    findById = async ({ id, options = {} }: {
        id: any,
        options?: QueryOptions<T>
    }) => {
        return await this.model.findById(id, null, options);
    }

    findByIdAndUpdate = async ({ id, update, options = {} }: {
        id: any,
        update: UpdateQuery<T>,
        options?: QueryOptions<T>
    }) => {
        return await this.model.findByIdAndUpdate(
            id,
            update,
            {
                new: true,
                runValidators: true,
                ...options
            }
        );
    }

    findOneAndUpdate = async ({ filter, update, options = {} }: {
        filter: QueryFilter<T>,
        update: UpdateQuery<T>,
        options?: QueryOptions<T>
    }) => {
        return await this.model.findOneAndUpdate(
            filter,
            update,
            {
                new: true,
                runValidators: true,
                ...options
            }
        );
    }

    create = async (data: Partial<T>) => {
        return await this.model.create(data);
    }

    find = async ({
        filter,
        options = {}
    }: {
        filter?: QueryFilter<T>;
        options?: QueryOptions<T>;
    }) => {
        return await this.model.find(filter, null, options);
    }
    save = async (document: any): Promise<any> => {
    return await document.save();
}
    paginate = async ({
    page,
    limit,
    populate,
    sort,
    search
}: {
    page?: number,
    limit?: number,
    populate?: any,
    sort?: any,
    search?: QueryFilter<T>
}) => {

    page = Number(page) || 1
    limit = Number(limit) || 2

    if (page < 0) page = 1
    if (limit < 0) limit = 2

    const skip = (page - 1) * limit

    const [data, totalDoc] = await Promise.all([
        this.model.find({ ...(search ?? {}) })
            .limit(limit)
            .skip(skip)
            .populate(populate)
            .sort(sort),

        this.model.countDocuments({ ...(search ?? {}) })
    ])

    const totalPages = Math.ceil(totalDoc / limit)

    return {
        meta: {
            currentPage: page,
            totalPages,
            totalDocuments: totalDoc,
            limit
        },
        data
    }
}
    deleteOne = async ({ filter }: {
        filter: QueryFilter<T>
    }) => {
        return await this.model.deleteOne(filter);
    }

}

export default Repository;
