import { GetObjectCommand, ObjectCannedACL, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { ACCESS_KEY_ID, APPLICATION_NAME, BUCKET_NAME, REGION, SECRET_ACCESS_KEY,} from "../../config/config";
import { nanoid } from "nanoid";
import { badRequestException } from "../error.handle";
import { Upload } from "@aws-sdk/lib-storage";
import { createReadStream, rm } from "fs";
import { resolve } from "path";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

class S3Service {
  private S3Client: S3Client;

  private kay(path: string, name: string) {
    return `${APPLICATION_NAME}/${nanoid(10)}-${path}/${name}`
  }

  constructor() {
    this.S3Client = new S3Client({
      region: REGION,
      credentials: {
        accessKeyId: ACCESS_KEY_ID,
        secretAccessKey: SECRET_ACCESS_KEY,
      },
    });
  }

  async uploadFile({
    Bucket = BUCKET_NAME,
    Path = "public",
    file,
    ACL = ObjectCannedACL.private
  }:{
    Bucket?: string;
    Path?: string;
    file : Express.Multer.File
    ACL ?: ObjectCannedACL
  }) {
    const command = new PutObjectCommand({
      Bucket,
      Key: this.kay(Path,file.originalname),
      Body: file.buffer,
      ACL,
      ContentType: file.mimetype,
    });

    await this.S3Client.send(command);
    if (!command.input.Key) {
        throw new badRequestException("file interrupted");
    }
    return command.input.Key;
  }

  async uploadFiles({
    Bucket = BUCKET_NAME,
    Path = "public",
    files,
    ACL = ObjectCannedACL.private
  }:{
    Bucket?: string;
    Path?: string;
    files : Express.Multer.File[]
    ACL ?: ObjectCannedACL
  }) {
    const keys: string[] = []
    for (const file of files) {
      const key = await this.uploadFile({
        Bucket,
        Path,
        ACL,
        file
      })
      keys.push(key)
    }
    return keys
  }

  async getFile({
    Bucket = BUCKET_NAME,
    Key
  }:{
    Bucket?: string;
    Key: string;
  }) {
    const command = new GetObjectCommand({
      Bucket,
      Key
    });

    return await this.S3Client.send(command);
  }

  async uploadLargeFile({
    Bucket = BUCKET_NAME,
    Path = "public",
    file,
    ACL = ObjectCannedACL.private,
    partSize = 5 * 1024 * 1024
  }:{
    Bucket?: string;
    Path?: string;
    file : Express.Multer.File
    ACL ?: ObjectCannedACL,
    partSize?: number
  }) {
    const upload = new Upload({
      partSize : partSize ,
      client: this.S3Client,
      params: {
        Bucket,
        Key: this.kay(Path,file.originalname),
        Body: createReadStream(file.path),
        ContentType: file.mimetype,
        ACL
      }
    })
    upload.on("httpUploadProgress", (progress) => {
      console.log("large file upload progress => ",progress);
    })
    const result = await upload.done();
    if (!result.Key) {
      throw new badRequestException("file interrupted");
    }
    const filePath = resolve(file.path)
    rm(filePath, ()=>{
      console.log("file removed");
      
    })
    return result.Key;
  }

  async createPresignedUrl({
    Bucket = BUCKET_NAME,
    Path = "public",
    fileName,
    ContentType,
    expiresIn = 90
  }:{
    Bucket ?: string,
    Path ?: string,
    fileName : string,
    ContentType : string,
    expiresIn ?: number
  }) {
    const Key = this.kay(Path , fileName)
    const command = new PutObjectCommand({
      Bucket,
      Key,
      ContentType,
    })
    const url = await getSignedUrl(this.S3Client, command, {
      expiresIn
    })

    return {
      url,
      key: command.input.Key
    }
  }
}


export default new S3Service();
