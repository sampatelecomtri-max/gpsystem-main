"use server"

import { getUserEmail } from "@/data/user";
import { db } from "@/lib/db";
import { sendResetPasswordEmail } from "@/lib/mail";
import { getActiveGPProfile } from "@/lib/gp-context";
import { generatePasswordToken } from "@/lib/token";
import { ResetSchema } from "@/schema";
import * as z from 'zod';


export const reset = async (values: z.infer<typeof ResetSchema>)=>{


    const validateField = ResetSchema.safeParse(values);

    if(!validateField.success){
        return {error :"Invalid Email"};
    }

    const {email} = validateField.data;

    const exitignUser = await getUserEmail(email);
    
    if(!exitignUser) {
        return { error : "Email not found"};
    }

    const passwordResetToken = await generatePasswordToken(email);
    const gpInfo = await getActiveGPProfile(exitignUser.gpProfileId);

    await sendResetPasswordEmail(
        passwordResetToken.email,
        passwordResetToken.token,
        gpInfo.gpnameinshort
    );

    return {success :"reset email sent"}





}