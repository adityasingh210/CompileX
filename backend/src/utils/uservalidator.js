const { z } = require("zod");

const registerSchema = z.object({

    firstName: z.string()
        .min(3,"First Name too short")
        .max(20,"First Name too long"),

    lastName: z.string()
        .min(3)
        .max(20)
        .optional(),

    emailId: z.email("Invalid Email"),

    password: z.string()
        .min(8,"Password must contain minimum 8 characters")
        .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/,"Weak Password"),

    age: z.number()
        .min(6)
        .max(80)
        .optional()

}).strict();

const loginSchema = z.object({

    emailId: z.email("Invalid Email"),

    password: z.string()
        .min(1,"Password Required")

}).strict();

module.exports = {
    registerSchema,
    loginSchema
};