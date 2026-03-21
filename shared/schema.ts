import { sql, relations } from "drizzle-orm";
import { pgTable, text, varchar, integer, timestamp, boolean, real, date } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

// Trainers table
export const trainers = pgTable("trainers", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  password: text("password").notNull(),
  name: text("name").notNull(),
  studioName: text("studio_name"),
  logoUrl: text("logo_url"),
  primaryColor: text("primary_color").default("#2D5BFF"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const trainersRelations = relations(trainers, ({ many }) => ({
  clients: many(clients),
}));

// Clients table
export const clients = pgTable("clients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull().references(() => trainers.id),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  accessCode: varchar("access_code").notNull().unique(),
  isArchived: boolean("is_archived").default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const clientsRelations = relations(clients, ({ one, many }) => ({
  trainer: one(trainers, {
    fields: [clients.trainerId],
    references: [trainers.id],
  }),
  mealPlans: many(mealPlans),
  bodyCompositions: many(bodyCompositions),
  appointments: many(appointments),
  foodDiary: many(foodDiary),
  clientTrainingPlans: many(clientTrainingPlans),
}));

// Meal Plans table
export const mealPlans = pgTable("meal_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => clients.id),
  name: text("name").notNull(),
  pdfUrl: text("pdf_url"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const mealPlansRelations = relations(mealPlans, ({ one, many }) => ({
  client: one(clients, {
    fields: [mealPlans.clientId],
    references: [clients.id],
  }),
  mealPlanDays: many(mealPlanDays),
}));

// Meal Plan Days table
export const mealPlanDays = pgTable("meal_plan_days", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  mealPlanId: varchar("meal_plan_id").notNull().references(() => mealPlans.id),
  dayNumber: integer("day_number").notNull(),
  totalCalories: real("total_calories"),
  totalProtein: real("total_protein"),
  totalCarbs: real("total_carbs"),
  totalFat: real("total_fat"),
});

export const mealPlanDaysRelations = relations(mealPlanDays, ({ one, many }) => ({
  mealPlan: one(mealPlans, {
    fields: [mealPlanDays.mealPlanId],
    references: [mealPlans.id],
  }),
  meals: many(meals),
}));

// Meals table
export const meals = pgTable("meals", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  mealPlanDayId: varchar("meal_plan_day_id").notNull().references(() => mealPlanDays.id),
  mealType: text("meal_type").notNull(), // Frühstück, Snack 1, Mittagessen, Snack 2, Abendessen
  name: text("name"),
});

export const mealsRelations = relations(meals, ({ one, many }) => ({
  mealPlanDay: one(mealPlanDays, {
    fields: [meals.mealPlanDayId],
    references: [mealPlanDays.id],
  }),
  foods: many(mealFoods),
}));

// Meal Foods table
export const mealFoods = pgTable("meal_foods", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  mealId: varchar("meal_id").notNull().references(() => meals.id),
  name: text("name").notNull(),
  amount: text("amount"),
  calories: real("calories"),
  protein: real("protein"),
  carbs: real("carbs"),
  fat: real("fat"),
  completed: boolean("completed").default(false),
  consumedGrams: real("consumed_grams").default(0),
});

export const mealFoodsRelations = relations(mealFoods, ({ one, many }) => ({
  meal: one(meals, {
    fields: [mealFoods.mealId],
    references: [meals.id],
  }),
  completions: many(mealFoodCompletions),
}));

export const mealFoodCompletions = pgTable("meal_food_completions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  foodId: varchar("food_id").notNull().references(() => mealFoods.id, { onDelete: "cascade" }),
  weekStart: date("week_start").notNull(),
  completed: boolean("completed").default(false),
  consumedGrams: real("consumed_grams").default(0),
});

export const mealFoodCompletionsRelations = relations(mealFoodCompletions, ({ one }) => ({
  food: one(mealFoods, {
    fields: [mealFoodCompletions.foodId],
    references: [mealFoods.id],
  }),
}));

// Body Compositions table
export const bodyCompositions = pgTable("body_compositions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => clients.id),
  measuredAt: timestamp("measured_at").notNull(),
  weight: real("weight"),
  bodyFatPercentage: real("body_fat_percentage"),
  muscleMass: real("muscle_mass"),
  waterPercentage: real("water_percentage"),
  bmi: real("bmi"),
  pdfUrl: text("pdf_url"),
  source: varchar("source", { length: 20 }).default("trainer"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const bodyCompositionsRelations = relations(bodyCompositions, ({ one }) => ({
  client: one(clients, {
    fields: [bodyCompositions.clientId],
    references: [clients.id],
  }),
}));

// Appointments table
export const appointments = pgTable("appointments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => clients.id),
  title: text("title").notNull(),
  description: text("description"),
  startTime: timestamp("start_time", { withTimezone: true }).notNull(),
  endTime: timestamp("end_time", { withTimezone: true }),
  location: text("location"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const appointmentsRelations = relations(appointments, ({ one }) => ({
  client: one(clients, {
    fields: [appointments.clientId],
    references: [clients.id],
  }),
}));

// Food Diary table - for additional foods added by clients
export const foodDiary = pgTable("food_diary", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => clients.id),
  date: date("date").notNull(),
  mealType: text("meal_type").notNull(),
  name: text("name").notNull(),
  amount: text("amount"),
  calories: real("calories"),
  protein: real("protein"),
  carbs: real("carbs"),
  fat: real("fat"),
  barcode: text("barcode"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const foodDiaryRelations = relations(foodDiary, ({ one }) => ({
  client: one(clients, {
    fields: [foodDiary.clientId],
    references: [clients.id],
  }),
}));

// Training Plans table - templates created by trainers
export const trainingPlans = pgTable("training_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  trainerId: varchar("trainer_id").notNull().references(() => trainers.id),
  name: text("name").notNull(),
  description: text("description"),
  totalSessions: integer("total_sessions").notNull(),
  price: real("price"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const trainingPlansRelations = relations(trainingPlans, ({ one, many }) => ({
  trainer: one(trainers, {
    fields: [trainingPlans.trainerId],
    references: [trainers.id],
  }),
  clientTrainingPlans: many(clientTrainingPlans),
}));

// Client Training Plans table - plans assigned to clients
export const clientTrainingPlans = pgTable("client_training_plans", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientId: varchar("client_id").notNull().references(() => clients.id),
  trainingPlanId: varchar("training_plan_id").notNull().references(() => trainingPlans.id),
  totalSessions: integer("total_sessions").notNull(),
  remainingSessions: integer("remaining_sessions").notNull(),
  status: varchar("status", { length: 20 }).default("active").notNull(), // active, deactivated
  assignedAt: timestamp("assigned_at").defaultNow().notNull(),
  deactivatedAt: timestamp("deactivated_at"),
});

export const clientTrainingPlansRelations = relations(clientTrainingPlans, ({ one, many }) => ({
  client: one(clients, {
    fields: [clientTrainingPlans.clientId],
    references: [clients.id],
  }),
  trainingPlan: one(trainingPlans, {
    fields: [clientTrainingPlans.trainingPlanId],
    references: [trainingPlans.id],
  }),
  sessions: many(trainingPlanSessions),
}));

// Training Plan Sessions table - individual completed sessions
export const trainingPlanSessions = pgTable("training_plan_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  clientTrainingPlanId: varchar("client_training_plan_id").notNull().references(() => clientTrainingPlans.id),
  appointmentId: varchar("appointment_id").references(() => appointments.id),
  completedAt: timestamp("completed_at").defaultNow().notNull(),
  completedBy: varchar("completed_by", { length: 20 }).default("manual").notNull(), // manual, appointment
  notes: text("notes"),
});

export const trainingPlanSessionsRelations = relations(trainingPlanSessions, ({ one }) => ({
  clientTrainingPlan: one(clientTrainingPlans, {
    fields: [trainingPlanSessions.clientTrainingPlanId],
    references: [clientTrainingPlans.id],
  }),
  appointment: one(appointments, {
    fields: [trainingPlanSessions.appointmentId],
    references: [appointments.id],
  }),
}));

// Zod schemas
export const insertTrainerSchema = createInsertSchema(trainers).pick({
  email: true,
  password: true,
  name: true,
  studioName: true,
});

export const insertClientSchema = createInsertSchema(clients).pick({
  trainerId: true,
  name: true,
  email: true,
  phone: true,
});

export const insertAppointmentSchema = createInsertSchema(appointments).pick({
  clientId: true,
  title: true,
  description: true,
  startTime: true,
  endTime: true,
  location: true,
});

export const insertFoodDiarySchema = createInsertSchema(foodDiary).pick({
  clientId: true,
  date: true,
  mealType: true,
  name: true,
  amount: true,
  calories: true,
  protein: true,
  carbs: true,
  fat: true,
  barcode: true,
});

export const insertTrainingPlanSchema = createInsertSchema(trainingPlans).pick({
  trainerId: true,
  name: true,
  description: true,
  totalSessions: true,
  price: true,
});

export const insertClientTrainingPlanSchema = createInsertSchema(clientTrainingPlans).pick({
  clientId: true,
  trainingPlanId: true,
  totalSessions: true,
  remainingSessions: true,
});

export const insertTrainingPlanSessionSchema = createInsertSchema(trainingPlanSessions).pick({
  clientTrainingPlanId: true,
  appointmentId: true,
  completedBy: true,
  notes: true,
});

// Types
export type Trainer = typeof trainers.$inferSelect;
export type InsertTrainer = z.infer<typeof insertTrainerSchema>;
export type Client = typeof clients.$inferSelect;
export type InsertClient = z.infer<typeof insertClientSchema>;
export type MealPlan = typeof mealPlans.$inferSelect;
export type MealPlanDay = typeof mealPlanDays.$inferSelect;
export type Meal = typeof meals.$inferSelect;
export type MealFood = typeof mealFoods.$inferSelect;
export type MealFoodCompletion = typeof mealFoodCompletions.$inferSelect;
export type BodyComposition = typeof bodyCompositions.$inferSelect;
export type Appointment = typeof appointments.$inferSelect;
export type InsertAppointment = z.infer<typeof insertAppointmentSchema>;
export type FoodDiaryEntry = typeof foodDiary.$inferSelect;
export type InsertFoodDiaryEntry = z.infer<typeof insertFoodDiarySchema>;
export type TrainingPlan = typeof trainingPlans.$inferSelect;
export type InsertTrainingPlan = z.infer<typeof insertTrainingPlanSchema>;
export type ClientTrainingPlan = typeof clientTrainingPlans.$inferSelect;
export type InsertClientTrainingPlan = z.infer<typeof insertClientTrainingPlanSchema>;
export type TrainingPlanSession = typeof trainingPlanSessions.$inferSelect;
export type InsertTrainingPlanSession = z.infer<typeof insertTrainingPlanSessionSchema>;

// Keep legacy users table for compatibility
export const users = pgTable("users", {
  id: varchar("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;
