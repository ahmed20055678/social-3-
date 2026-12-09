
import mongoose, { Types } from "mongoose";
import { AllowEnum, AvailabilityEnum } from "../../common/enums/post.enume";

export interface IPost {
    content: string,
    attachments: string[],
    folderId: string,
    createdBy: Types.ObjectId,
    tags?: Types.ObjectId[],
    likes?: Types.ObjectId[],

    allowComment?: AllowEnum,
    availability?: AvailabilityEnum
}

const PostScheme = new mongoose.Schema<IPost>({
    content: {
    type: String,
    trim: true,
    required: function () {
        return !this.attachments.length;
    }
    },
    attachments: [String],
    folderId: { type: String, trim: true, required: true },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    tags: [{ type: Types.ObjectId, ref: "User" }],
    likes: [{ type: Types.ObjectId, ref: "User" }],
    allowComment: {
        type: String,
        enum: AllowEnum,
        default: AllowEnum.allow
    },
    availability: {
        type: String,
        enum: AvailabilityEnum,
        default: AvailabilityEnum.available
    }
}, {
    timestamps: true,
    strictQuery: true,
    toJSON: {virtuals:true},
    toObject: {virtuals:true}
});
PostScheme.virtual("comments", {
    ref: "Comment",
    localField: "_id",
    foreignField: "postId"
});

const PostModel =
    mongoose.models.Post ||
    mongoose.model<IPost>("Post", PostScheme);

export default PostModel;