import { App, cert, initializeApp } from "firebase-admin";
import { getMessaging } from "firebase-admin/messaging";
import { readFileSync } from "fs";
import { join } from "path";
class NotificationService {
    private clint: App;

    constructor() {
        this.clint = initializeApp({
            credential: cert(
                JSON.parse(
readFileSync(
    join(
        process.cwd(),
        "src",
        "config",
        "test-59d3d-firebase-adminsdk-fbsvc-fac760fe00.json"
    ),
    "utf-8"
)
)
            )
        });
    }

    async sendNotification({token,data}:{token:string,data:{title:string,body:string}}){
        return await getMessaging(this.clint).send({
            token,
            data,
        })
    }

    async sendNotifications({tokens,data}:{tokens:string[],data:{title:string,body:string}}){
        return await getMessaging(this.clint).sendEachForMulticast({
            tokens,
            data,
        })
    }
}



export default new NotificationService()