import { GetObjectCommand, ObjectCannedACL, PutObjectCommand, S3Client,ListObjectsCommand, DeleteObjectCommand, DeleteObjectsCommand } from "@aws-sdk/client-s3";
import { AWS_ACCESS_KEY, AWS_BUCKET_NAME, AWS_REGION, AWS_SECRET_ACCESS_KEY } from "../config/config";
import { randomUUID } from "node:crypto";
import { Store_Enum } from "../common/enums/multer.enum";
import {createReadStream} from "node:fs";
import { Upload } from "@aws-sdk/lib-storage";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";


export class S3Service {
    static uploadFiles(arg0: { files: Express.Multer.File[]; path: string; }): string[] | PromiseLike<string[]> {
        throw new Error("Method not implemented.");
    }
    static deleteFiles(keys: string[]) {
        throw new Error("Method not implemented.");
    }

    private readonly client: S3Client;

    constructor() {
        this.client = new S3Client({
            region: AWS_REGION,
            credentials: {
                accessKeyId: AWS_ACCESS_KEY,
                secretAccessKey: AWS_SECRET_ACCESS_KEY
            }
        });
    }
    uploadFile =async ({ACL=ObjectCannedACL.private, path="General", file,store_type = Store_Enum.memory}:{ACL:ObjectCannedACL, path:string, file:Express.Multer.File,store_type?:Store_Enum})=>{
        const command = new PutObjectCommand({
            Bucket: AWS_BUCKET_NAME,
            Key: `your-file-key/${path}/${randomUUID()}__${file.originalname}`,
            Body: store_type === Store_Enum.memory ? file.buffer : createReadStream(file.path),
            ACL,
            ContentType: file.mimetype
        });
        await this.client.send(command);
        return command.input.Key;
    } 
    uploadLargeFile =async ({ACL=ObjectCannedACL.private, path="General", file,store_type = Store_Enum.memory}:{ACL:ObjectCannedACL, path:string, file:Express.Multer.File,store_type?:Store_Enum})=>{
        const command = new Upload({
            client: this.client,
            params: {
                Bucket: AWS_BUCKET_NAME,
                Key: `your-file-key/${path}/${randomUUID()}__${file.originalname}`,
                Body: store_type === Store_Enum.memory ? file.buffer : createReadStream(file.path),
                ACL,
                ContentType: file.mimetype
            }
        });
        const result = await command.done();
        return result.Key;
    };
    uploadFiles =async ({ACL=ObjectCannedACL.private, path="General", files,store_type = Store_Enum.disk,LargeFile=false}:{ACL:ObjectCannedACL, path:string, files:Express.Multer.File[],store_type?:Store_Enum,LargeFile?:boolean})=>{
        let keys
        if(LargeFile){
            keys = await Promise.all(files.map(async (file)=>{  
                return this.uploadLargeFile({ACL,path,file,store_type})
            }))}else{
                keys = await Promise.all(files.map(async (file)=>{  
            return this.uploadFile({ACL,path,file,store_type})
        }))
            }

    }
    getFile =async (keys:string)=>{
        const command = new GetObjectCommand({
            Bucket: AWS_BUCKET_NAME,
            Key: keys
        });
        return this.client.send(command);
    }

    deleteFile =async (Key:string)=>{
        const command = new DeleteObjectCommand({
            Bucket: AWS_BUCKET_NAME,
            Key,
        });
        return this.client.send(command);
    }

    deleteFiles =async (Keys:string[])=>{
        const mapped= Keys.map((K)=>{
            return {Key:K}
        })
        const command = new DeleteObjectsCommand({
            Bucket: AWS_BUCKET_NAME,
            Delete: {
                Objects: mapped,
            }
        });
        return this.client.send(command);
    }

    getFiles =async (folderName:string)=>{
        const command = new ListObjectsCommand({
            Bucket: AWS_BUCKET_NAME,
            Prefix:`social_media_app/${folderName}/`
        });
        return this.client.send(command);
    }

    deleteFolder =async (folderName:string)=>{
        const {Contents} = await this.getFiles(folderName)
        const mapped= Contents?.map((file)=>{
            return file.Key!
        })
        return this.deleteFiles(mapped as string[])
    }

    async createSignedUrl({
    fileName,
    path = "General",
    ContentType,
    expiresIn = 60  
}: {
    fileName?: string,
    ContentType: string,
    expiresIn?: number,
    path?: string
}) {
    const commend = new PutObjectCommand({
        Bucket: AWS_BUCKET_NAME,
        Key: `social_media_app/${path}/${randomUUID()}__${fileName}`,
        ContentType
    })

    const url = await getSignedUrl(this.client, commend, { expiresIn })
    return { url, key: commend.input.Key }
}

async getSignedUrl(Key: string, expiresIn: number = 60 * 5,download?:string|undefined) {
    const commend = new GetObjectCommand({
        Bucket: AWS_BUCKET_NAME,
        Key,
        ResponseContentDisposition: download ? `attachment; filename="${Key.split("/").pop()}"` : undefined
    })

    const url = await getSignedUrl(this.client, commend, { expiresIn })
    return url
}
    }
