import { z } from "zod";

export const DisposalPlaceTypeEnum = z.enum(["SAMSAN", "KABARSTHAN"]);
export type DisposalPlaceTypeValue = z.infer<typeof DisposalPlaceTypeEnum>;

export const BurialCremationCertificateTypeEnum = z.enum(["CREMATION", "BURIAL"]);
export type BurialCremationCertificateTypeValue = z.infer<
  typeof BurialCremationCertificateTypeEnum
>;

export const DeceasedGenderEnum = z.enum(["MALE", "FEMALE", "OTHER"]);
export type DeceasedGenderValue = z.infer<typeof DeceasedGenderEnum>;

export const AgeUnitEnum = z.enum(["YEARS", "MONTHS", "DAYS"]);
export type AgeUnitValue = z.infer<typeof AgeUnitEnum>;

export const ApplicationStatusEnum = z.enum([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "ISSUED",
  "CANCELLED",
]);
export type ApplicationStatusValue = z.infer<typeof ApplicationStatusEnum>;

export const DisposalPlaceSchema = z.object({
  gpProfileId: z.string().optional().nullable(),
  placeName: z
    .string()
    .trim()
    .min(2, "Place name must be at least 2 characters")
    .max(150, "Place name cannot exceed 150 characters"),
  placeType: DisposalPlaceTypeEnum,
  villageOrMouza: z
    .string()
    .trim()
    .min(2, "Village / Mouza is required")
    .max(120, "Village / Mouza cannot exceed 120 characters"),
  gramSansad: z
    .string()
    .trim()
    .min(1, "Gram Sansad is required")
    .max(80, "Gram Sansad cannot exceed 80 characters"),
  address: z
    .string()
    .trim()
    .min(3, "Address must be at least 3 characters")
    .max(300, "Address cannot exceed 300 characters"),
  landmark: z
    .string()
    .trim()
    .max(200, "Landmark cannot exceed 200 characters")
    .optional()
    .or(z.literal("")),
  isActive: z.boolean().default(true),
  remarks: z
    .string()
    .trim()
    .max(500, "Remarks cannot exceed 500 characters")
    .optional()
    .or(z.literal("")),
});

export type DisposalPlaceFormData = z.infer<typeof DisposalPlaceSchema>;

export const SupportingDocumentSchema = z.object({
  name: z.string().min(1),
  url: z.string().url(),
  publicId: z.string().optional(),
  fileType: z.string().optional(),
  fileSize: z.number().optional(),
  uploadedAt: z.string().optional(),
});

export type SupportingDocumentItem = z.infer<typeof SupportingDocumentSchema>;

export const DeceasedRegistrationSchema = z
  .object({
    gpProfileId: z.string().optional().nullable(),
    deceasedName: z
      .string()
      .trim()
      .min(2, "Deceased person's full name is required")
      .max(120, "Name cannot exceed 120 characters"),
    fatherOrHusbandName: z
      .string()
      .trim()
      .min(2, "Father's / Husband's name is required")
      .max(120, "Name cannot exceed 120 characters"),
    motherName: z
      .string()
      .trim()
      .max(120, "Mother's name cannot exceed 120 characters")
      .optional()
      .or(z.literal("")),
    gender: DeceasedGenderEnum,
    ageAtDeath: z.coerce
      .number({
        required_error: "Age at death is required",
        invalid_type_error: "Age must be a valid number",
      })
      .int("Age must be a whole number")
      .min(0, "Age cannot be negative")
      .max(150, "Age cannot exceed 150"),
    ageUnit: AgeUnitEnum.default("YEARS"),
    dateOfDeath: z.coerce.date({
      required_error: "Date of death is required",
      invalid_type_error: "Invalid date of death",
    }),
    timeOfDeath: z
      .string()
      .trim()
      .max(20, "Time of death cannot exceed 20 characters")
      .optional()
      .or(z.literal("")),
    permanentAddress: z
      .string()
      .trim()
      .min(3, "Permanent address is required")
      .max(300, "Permanent address cannot exceed 300 characters"),
    village: z
      .string()
      .trim()
      .min(2, "Village is required")
      .max(120, "Village cannot exceed 120 characters"),
    postOffice: z
      .string()
      .trim()
      .min(2, "Post office is required")
      .max(100, "Post office cannot exceed 100 characters"),
    policeStation: z
      .string()
      .trim()
      .min(2, "Police station is required")
      .max(100, "Police station cannot exceed 100 characters"),
    district: z
      .string()
      .trim()
      .min(2, "District is required")
      .max(100, "District cannot exceed 100 characters"),
    state: z
      .string()
      .trim()
      .min(2, "State is required")
      .max(80, "State cannot exceed 80 characters")
      .default("West Bengal"),
    aadhaarNumber: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine(
        (val) => !val || /^\d{12}$/.test(val),
        "Aadhaar number must be exactly 12 digits"
      ),
    informantName: z
      .string()
      .trim()
      .min(2, "Informant / applicant name is required")
      .max(120, "Informant name cannot exceed 120 characters"),
    relationshipWithDeceased: z
      .string()
      .trim()
      .min(2, "Relationship with deceased is required")
      .max(80, "Relationship cannot exceed 80 characters"),
    applicantMobile: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number"),
    placeType: BurialCremationCertificateTypeEnum,
    disposalPlaceId: z
      .string()
      .trim()
      .min(1, "Please select a Samsan or Kabarsthan"),
    dateOfDisposal: z.coerce.date({
      required_error: "Date of cremation / burial is required",
      invalid_type_error: "Invalid date of cremation / burial",
    }),
    remarks: z
      .string()
      .trim()
      .max(500, "Remarks cannot exceed 500 characters")
      .optional()
      .or(z.literal("")),
    supportingDocuments: z.array(SupportingDocumentSchema).optional().default([]),
    editReason: z.string().trim().max(300).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    if (data.dateOfDeath > todayEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateOfDeath"],
        message: "Date of death cannot be in the future",
      });
    }

    const deathDay = new Date(
      data.dateOfDeath.getFullYear(),
      data.dateOfDeath.getMonth(),
      data.dateOfDeath.getDate()
    );
    const disposalDay = new Date(
      data.dateOfDisposal.getFullYear(),
      data.dateOfDisposal.getMonth(),
      data.dateOfDisposal.getDate()
    );

    if (disposalDay < deathDay) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateOfDisposal"],
        message: "Date of cremation / burial cannot be before date of death",
      });
    }

    if (data.dateOfDisposal > todayEnd) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["dateOfDisposal"],
        message: "Date of cremation / burial cannot be in the future",
      });
    }
  });

export type DeceasedRegistrationFormData = z.infer<
  typeof DeceasedRegistrationSchema
>;

export const ApprovalActionSchema = z
  .object({
    registrationId: z.string().min(1),
    action: z.enum(["APPROVE", "REJECT"]),
    remarks: z.string().trim().max(500).optional().or(z.literal("")),
  })
  .superRefine((data, ctx) => {
    if (data.action === "REJECT" && (!data.remarks || data.remarks.length < 3)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["remarks"],
        message: "Please provide a rejection reason (at least 3 characters)",
      });
    }
  });

export const IssueCertificateSchema = z.object({
  registrationId: z.string().min(1),
  issueDate: z.coerce.date().optional(),
  issuePlace: z.string().trim().min(2).max(100).optional(),
  issuingAuthorityName: z.string().trim().min(2).max(120).optional(),
  issuingAuthorityDesignation: z.string().trim().min(2).max(120).optional(),
});

export const EditIssuedCertificateSchema = z.object({
  certificateId: z.string().min(1),
  deceasedName: z.string().trim().min(2).max(120),
  fatherOrHusbandName: z.string().trim().min(2).max(120),
  ageDisplay: z.string().trim().min(1).max(40),
  gender: DeceasedGenderEnum,
  dateOfDeath: z.coerce.date(),
  dateOfDisposal: z.coerce.date(),
  disposalPlaceName: z.string().trim().min(2).max(150),
  villageOrAddress: z.string().trim().min(3).max(300),
  informantName: z.string().trim().min(2).max(120),
  editReason: z
    .string()
    .trim()
    .min(5, "Reason for modifying an issued certificate is required (min 5 chars)")
    .max(300),
});

export const CancelCertificateSchema = z.object({
  certificateId: z.string().min(1),
  cancellationReason: z
    .string()
    .trim()
    .min(5, "Cancellation reason is required (min 5 characters)")
    .max(300),
});

export const ReissueCertificateSchema = z.object({
  registrationId: z.string().min(1),
  reissueReason: z
    .string()
    .trim()
    .min(5, "Authorized reissue reason is required (min 5 characters)")
    .max(300),
  issuePlace: z.string().trim().min(2).max(100).optional(),
  issuingAuthorityName: z.string().trim().min(2).max(120).optional(),
  issuingAuthorityDesignation: z.string().trim().min(2).max(120).optional(),
});
