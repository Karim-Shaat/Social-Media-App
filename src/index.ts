import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import userRouter, {
  routes as userRoutes,
} from "./modules/user/user.controller";
import { PORT } from "./config/config";
import { DBConnection } from "./DB/mongo.connection";
import chalk from "chalk";
import type { IError } from "./utils/error.handle";
import { userModel } from "./DB/models/user.model";




const app = express();
app.use(express.json());
DBConnection();

app.use(userRoutes.base, userRouter);
app.use("/uploads", express.static("uploads"))


app.get("/hooks",async(req ,res)=>{
  const user = new userModel({
    fullName : "mohamed mohamed",
    email: "karim@ka.com",
    password:"karim123",
    userName: "karim sh0aat",
    phone: "0101010101"
  })
  const data = await user.save()
  
  res.json(data)

})

// app.patch( "/test", auth, uploadFile({ storageType: StorageTypeEnum.memory }).single("image"), successRes(async (req) => {
//     if (!req.file) {
//       throw new badRequestException("file is required");
//     }
//     const { data } = await UserServices.updateProfileImageService({user: req.user as HUser, file: req.file});
//     return { data };
//   })
// )








app.use((err: IError, req: Request, res: Response, next: NextFunction) => {
  res.status(err.statusCode || 500).json({
    msg: err.message,
    statusCode: err.statusCode,
  });
});

app.listen(PORT, () => {
  console.log(chalk.green("Server Is Running . .. .. .. ."));
});
