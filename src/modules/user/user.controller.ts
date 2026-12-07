import { Router } from "express";
import { UserServices } from "./user.services";
import { successRes } from "../../utils/success.res";
import { auth } from "../../middlewares/auth.middleware";
import { StorageTypeEnum, uploadFile } from "../../utils/multer/upload.file";
import { badRequestException } from "../../utils/error.handle";
import { HUser } from "./user.types";
import s3Services from "../../utils/aws/s3.services";
import { promisify } from "node:util";
import { pipeline } from "node:stream";
import { Types } from "mongoose";





const router = Router();
export const routes = {
  base: "/users",
  signUp: "/signup", //post
  logIn: "/login", //POSt
  profile: "/me", //GET
  profileImage: "/profile-image", //PATCH
  profileImages: "/profile-images", //PATCH
  getImage: "/get-image/*x", //GET
  uploadLargeFile: "/upload-large-file" ,//PATCH
  presigned: "/presigned", //POST
};

router.post(routes.signUp, successRes( async (req, res) => {
  const { body } = req;
  const { data } = await UserServices.signUpService(body);
  return{
    data,
  }
}));

router.post(routes.logIn,successRes( async(req, res) =>{
  const {identifier, password} =req.body
  const {data } = await UserServices.loginService({identifier, password}) 

  return{
    data
  }
}))

router.get(routes.profile, auth, successRes( async (req, res)=>{
  const { user, jti } = req
  return{
    data: user as Object
  }
}))

router.patch( routes.profileImage, auth, uploadFile({ storageType: StorageTypeEnum.memory }).single("image"), successRes(async (req) => {
    if (!req.file) {
      throw new badRequestException("file is required");
    }
    const { data } = await UserServices.updateProfileImageService({user: req.user as HUser, file: req.file});
    return { data };
  })
)

router.patch( routes.profileImages, auth, uploadFile({ storageType: StorageTypeEnum.memory }).array("image"), successRes(async (req) => {
    if (!req.files?.length) {
      throw new badRequestException("file is required");
    }
    const { data } = await UserServices.updateProfileImagesService( req.user as HUser, req.files as Express.Multer.File[]);
    return { data };
  }),
)

const createWritePipe = promisify(pipeline);

router.get(routes.getImage,async(req ,res)=>{
  const filePath = req.params.x;
  if (!Array.isArray(filePath) || !filePath.length){
    throw new badRequestException("Invalid file path");
  }
  const path = filePath.join("/")
  const { Body } = await s3Services.getFile({Key: path})
  
  return createWritePipe(Body as NodeJS.ReadableStream, res)
  
})

router.patch( routes.uploadLargeFile, uploadFile({ storageType: StorageTypeEnum.hard, dest: "large-files" }).single("large-file"), 
// successRes(async (req) => {
//    const file = req.file as Express.Multer.File
//    const  data  = await s3Services.uploadLargeFile({
//      file
//    })
//    return { data };
// })
  async(req, res) => {
    const file = req.file as Express.Multer.File
    const  data  = await s3Services.uploadLargeFile({
      file
    })
    return res.json({
      data
    }) 
   }
)

router.post(routes.presigned, auth, successRes(async (req, res)=>{
  const { data } =await UserServices.presignerCreateService(req.body.fileName, req.body.contentType, req.user?._id as Types.ObjectId)

  return{ data }
}))


export default router;
