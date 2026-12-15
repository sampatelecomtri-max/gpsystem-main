import * as z from "zod";

export const gpProfileSchema = z.object({
  gpname: z.string().trim().min(2, "Gram Panchayat name must be at least 2 characters"),
  gpaddress: z.string().trim().min(5, "Address must be at least 5 characters"),
  nameinprodhan: z.string().trim().min(2, "Prodhan / office title must be at least 2 characters"),
  gpcode: z
    .string()
    .trim()
    .min(2, "GP code must be at least 2 characters")
    .max(20, "GP code cannot exceed 20 characters")
    .transform((v) => v.toUpperCase()),
  gpnameinshort: z.string().trim().min(2, "Short name must be at least 2 characters"),
  blockname: z.string().trim().min(2, "Block name must be at least 2 characters"),
  gpshortname: z.string().trim().min(2, "Short name must be at least 2 characters"),
  prodhanMessage: z.string().optional().nullable(),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/, "Slug must contain only lowercase letters, numbers, and hyphens")
    .optional()
    .nullable()
    .or(z.literal("")),
  lgdCode: z.string().trim().optional().nullable(),
  district: z.string().trim().optional().nullable(),
  state: z.string().trim().default("West Bengal"),
  pincode: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "PIN code must be 6 digits")
    .optional()
    .nullable()
    .or(z.literal("")),
  postOffice: z.string().trim().optional().nullable(),
  policeStation: z.string().trim().optional().nullable(),
  subDivision: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  email: z.string().trim().email("Invalid email address").optional().nullable().or(z.literal("")),
  website: z.string().trim().url("Invalid website URL").optional().nullable().or(z.literal("")),
  logoUrl: z.string().trim().optional().nullable(),
  logoKey: z.string().trim().optional().nullable(),
  isActive: z.boolean().default(true),
});

export const gpCreateWithAdminSchema = gpProfileSchema
  .extend({
    createAdminAccount: z.boolean().default(true),
    adminName: z.string().trim().optional().or(z.literal("")),
    adminEmail: z
      .string()
      .trim()
      .email("Valid admin email is required")
      .optional()
      .or(z.literal("")),
    adminPassword: z.string().optional().or(z.literal("")),
    adminMobileNumber: z
      .string()
      .trim()
      .regex(/^[0-9]{10}$/, "Mobile number must be 10 digits")
      .optional()
      .or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (!data.createAdminAccount) return;

    if (!data.adminEmail || !data.adminEmail.trim()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Admin login email is required",
        path: ["adminEmail"],
      });
    }
    if (!data.adminPassword || data.adminPassword.length < 6) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Admin password must be at least 6 characters",
        path: ["adminPassword"],
      });
    }
    if (!data.adminMobileNumber || !/^[0-9]{10}$/.test(data.adminMobileNumber.trim())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Admin mobile number must be 10 digits",
        path: ["adminMobileNumber"],
      });
    }
  });

export const gpProfileUpdateSchema = gpProfileSchema.partial().extend({
  id: z.string().min(1, "GP Profile ID is required"),
});

export const gpSwitchSchema = z.object({
  gpProfileId: z.string().min(1, "Gram Panchayat selection is required"),
});

export type GPProfileInput = z.infer<typeof gpProfileSchema>;
export type GPProfileCreateInput = z.infer<typeof gpCreateWithAdminSchema>;
export type GPProfileUpdateInput = z.infer<typeof gpProfileUpdateSchema>;
export type GPSwitchInput = z.infer<typeof gpSwitchSchema>;
