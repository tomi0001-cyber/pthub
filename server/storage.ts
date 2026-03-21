import {
  trainers, clients, mealPlans, mealPlanDays, meals, mealFoods,
  mealFoodCompletions,
  bodyCompositions, appointments, foodDiary,
  trainingPlans, clientTrainingPlans, trainingPlanSessions,
  type Trainer, type InsertTrainer, type Client, type InsertClient,
  type MealPlan, type MealPlanDay, type Meal, type MealFood,
  type MealFoodCompletion,
  type BodyComposition, type Appointment, type InsertAppointment,
  type FoodDiaryEntry, type InsertFoodDiaryEntry,
  type TrainingPlan, type InsertTrainingPlan,
  type ClientTrainingPlan, type InsertClientTrainingPlan,
  type TrainingPlanSession, type InsertTrainingPlanSession
} from "@shared/schema";
import { db } from "./db";
import { eq, and, gte, lte, lt, desc, asc, inArray } from "drizzle-orm";
import { v4 as uuidv4 } from "uuid";

export interface IStorage {
  // Trainers
  getTrainerById(id: string): Promise<Trainer | undefined>;
  getTrainerByEmail(email: string): Promise<Trainer | undefined>;
  createTrainer(trainer: InsertTrainer & { password: string }): Promise<Trainer>;
  updateTrainer(id: string, data: Partial<Trainer>): Promise<Trainer | undefined>;

  // Clients
  getClientById(id: string): Promise<Client | undefined>;
  getClientByAccessCode(accessCode: string): Promise<Client | undefined>;
  getClientsByTrainerId(trainerId: string): Promise<Client[]>;
  createClient(client: InsertClient): Promise<Client>;

  // Meal Plans
  getMealPlansByClientId(clientId: string): Promise<MealPlan[]>;
  createMealPlan(clientId: string, name: string, pdfUrl?: string): Promise<MealPlan>;
  deleteMealPlansByClientId(clientId: string): Promise<void>;
  getMealPlanDayByNumber(mealPlanId: string, dayNumber: number): Promise<MealPlanDay | undefined>;
  createMealPlanDay(data: Omit<MealPlanDay, "id">): Promise<MealPlanDay>;
  getMealsByDayId(dayId: string): Promise<Meal[]>;
  createMeal(data: Omit<Meal, "id">): Promise<Meal>;
  getMealFoodsByMealId(mealId: string): Promise<MealFood[]>;
  createMealFood(data: Omit<MealFood, "id">): Promise<MealFood>;
  updateMealFood(id: string, data: Partial<MealFood>): Promise<MealFood | undefined>;
  getCompletionsForWeek(foodIds: string[], weekStart: string): Promise<MealFoodCompletion[]>;
  upsertCompletion(foodId: string, weekStart: string, data: { completed?: boolean; consumedGrams?: number }): Promise<MealFoodCompletion>;

  // Body Compositions
  getBodyCompositionsByClientId(clientId: string): Promise<BodyComposition[]>;
  createBodyComposition(data: Partial<Omit<BodyComposition, "id" | "createdAt">> & { clientId: string; measuredAt: Date }): Promise<BodyComposition>;
  deleteBodyComposition(id: string, clientId: string): Promise<void>;

  // Appointments
  getAppointmentsByClientId(clientId: string): Promise<Appointment[]>;
  getNextAppointment(clientId: string): Promise<Appointment | undefined>;
  getUpcomingAppointmentsForTrainer(trainerId: string, startDate: Date, endDate: Date): Promise<(Appointment & { clientName: string })[]>;
  createAppointment(data: InsertAppointment): Promise<Appointment>;
  updateAppointment(id: string, data: Partial<InsertAppointment>): Promise<Appointment | undefined>;
  deleteAppointment(id: string): Promise<void>;

  // Food Diary
  getFoodDiaryByClientAndDate(clientId: string, date: string): Promise<FoodDiaryEntry[]>;
  getAllFoodDiaryByClientId(clientId: string): Promise<FoodDiaryEntry[]>;
  createFoodDiaryEntry(data: InsertFoodDiaryEntry): Promise<FoodDiaryEntry>;
}

function generateAccessCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 8; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

export class DatabaseStorage implements IStorage {
  // Trainers
  async getTrainerById(id: string): Promise<Trainer | undefined> {
    const [trainer] = await db.select().from(trainers).where(eq(trainers.id, id));
    return trainer || undefined;
  }

  async getTrainerByEmail(email: string): Promise<Trainer | undefined> {
    const [trainer] = await db.select().from(trainers).where(eq(trainers.email, email.toLowerCase()));
    return trainer || undefined;
  }

  async createTrainer(data: InsertTrainer & { password: string }): Promise<Trainer> {
    const [trainer] = await db
      .insert(trainers)
      .values({
        ...data,
        email: data.email.toLowerCase(),
      })
      .returning();
    return trainer;
  }

  async updateTrainer(id: string, data: Partial<Trainer>): Promise<Trainer | undefined> {
    const [trainer] = await db
      .update(trainers)
      .set(data)
      .where(eq(trainers.id, id))
      .returning();
    return trainer || undefined;
  }

  // Clients
  async getClientById(id: string): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.id, id));
    return client || undefined;
  }

  async getClientByAccessCode(accessCode: string): Promise<Client | undefined> {
    const [client] = await db.select().from(clients).where(eq(clients.accessCode, accessCode.toUpperCase()));
    return client || undefined;
  }

  async getClientsByTrainerId(trainerId: string): Promise<Client[]> {
    return db.select().from(clients).where(eq(clients.trainerId, trainerId)).orderBy(asc(clients.name));
  }

  async createClient(data: InsertClient): Promise<Client> {
    const accessCode = generateAccessCode();
    const [client] = await db
      .insert(clients)
      .values({
        ...data,
        accessCode,
      })
      .returning();
    return client;
  }

  async updateClient(id: string, data: Partial<Client>): Promise<Client | undefined> {
    const [client] = await db
      .update(clients)
      .set(data)
      .where(eq(clients.id, id))
      .returning();
    return client || undefined;
  }

  async deleteClient(id: string): Promise<void> {
    // Delete all related data first
    await this.deleteMealPlansByClientId(id);
    await db.delete(bodyCompositions).where(eq(bodyCompositions.clientId, id));
    await db.delete(appointments).where(eq(appointments.clientId, id));
    await db.delete(foodDiary).where(eq(foodDiary.clientId, id));
    // Finally delete the client
    await db.delete(clients).where(eq(clients.id, id));
  }

  async getCompletedMealFoodsByClientAndDate(clientId: string, date: string): Promise<(MealFood & { mealType: string })[]> {
    // Get the day number from the date (1=Monday, 7=Sunday)
    const dateObj = new Date(date);
    const dayOfWeek = dateObj.getDay();
    const dayNumber = dayOfWeek === 0 ? 7 : dayOfWeek;

    // Get the client's meal plans
    const clientMealPlans = await this.getMealPlansByClientId(clientId);
    if (clientMealPlans.length === 0) return [];

    const currentPlan = clientMealPlans[0];
    const dayData = await this.getMealPlanDayByNumber(currentPlan.id, dayNumber);
    if (!dayData) return [];

    const mealsData = await this.getMealsByDayId(dayData.id);
    const completedFoods: (MealFood & { mealType: string })[] = [];

    for (const meal of mealsData) {
      const foods = await this.getMealFoodsByMealId(meal.id);
      const completed = foods.filter(f => f.completed);
      completedFoods.push(...completed.map(f => ({ ...f, mealType: meal.mealType })));
    }

    return completedFoods;
  }

  async getAllCompletedMealFoodsByClientId(clientId: string): Promise<{ date: string; food: MealFood & { mealType: string } }[]> {
    // Get the client's meal plans
    const clientMealPlans = await this.getMealPlansByClientId(clientId);
    if (clientMealPlans.length === 0) return [];

    const currentPlan = clientMealPlans[0];
    const result: { date: string; food: MealFood & { mealType: string } }[] = [];

    // Get all days and their completed foods
    for (let dayNum = 1; dayNum <= 7; dayNum++) {
      const dayData = await this.getMealPlanDayByNumber(currentPlan.id, dayNum);
      if (!dayData) continue;

      const mealsData = await this.getMealsByDayId(dayData.id);
      for (const meal of mealsData) {
        const foods = await this.getMealFoodsByMealId(meal.id);
        const completed = foods.filter(f => f.completed);
        
        // Calculate the date for this day number in the current week
        const today = new Date();
        const currentDayOfWeek = today.getDay() === 0 ? 7 : today.getDay();
        const diff = dayNum - currentDayOfWeek;
        const targetDate = new Date(today);
        targetDate.setDate(today.getDate() + diff);
        const dateStr = targetDate.toISOString().split('T')[0];

        completed.forEach(f => {
          result.push({ date: dateStr, food: { ...f, mealType: meal.mealType } });
        });
      }
    }

    return result;
  }

  // Meal Plans
  async getMealPlansByClientId(clientId: string): Promise<MealPlan[]> {
    return db.select().from(mealPlans).where(eq(mealPlans.clientId, clientId)).orderBy(desc(mealPlans.createdAt));
  }

  async createMealPlan(clientId: string, name: string, pdfUrl?: string): Promise<MealPlan> {
    const [plan] = await db
      .insert(mealPlans)
      .values({ clientId, name, pdfUrl })
      .returning();
    return plan;
  }

  async deleteMealPlansByClientId(clientId: string): Promise<void> {
    const plans = await this.getMealPlansByClientId(clientId);
    for (const plan of plans) {
      const days = await db.select().from(mealPlanDays).where(eq(mealPlanDays.mealPlanId, plan.id));
      for (const day of days) {
        const dayMeals = await db.select().from(meals).where(eq(meals.mealPlanDayId, day.id));
        for (const meal of dayMeals) {
          await db.delete(mealFoods).where(eq(mealFoods.mealId, meal.id));
        }
        await db.delete(meals).where(eq(meals.mealPlanDayId, day.id));
      }
      await db.delete(mealPlanDays).where(eq(mealPlanDays.mealPlanId, plan.id));
    }
    await db.delete(mealPlans).where(eq(mealPlans.clientId, clientId));
  }

  async getMealPlanDayByNumber(mealPlanId: string, dayNumber: number): Promise<MealPlanDay | undefined> {
    const [day] = await db
      .select()
      .from(mealPlanDays)
      .where(and(eq(mealPlanDays.mealPlanId, mealPlanId), eq(mealPlanDays.dayNumber, dayNumber)));
    return day || undefined;
  }

  async createMealPlanDay(data: Omit<MealPlanDay, "id">): Promise<MealPlanDay> {
    const [day] = await db.insert(mealPlanDays).values(data).returning();
    return day;
  }

  async getMealsByDayId(dayId: string): Promise<Meal[]> {
    return db.select().from(meals).where(eq(meals.mealPlanDayId, dayId));
  }

  async createMeal(data: Omit<Meal, "id">): Promise<Meal> {
    const [meal] = await db.insert(meals).values(data).returning();
    return meal;
  }

  async getMealFoodsByMealId(mealId: string): Promise<MealFood[]> {
    return db.select().from(mealFoods).where(eq(mealFoods.mealId, mealId));
  }

  async createMealFood(data: Omit<MealFood, "id">): Promise<MealFood> {
    const [food] = await db.insert(mealFoods).values(data).returning();
    return food;
  }

  async updateMealFood(id: string, data: Partial<MealFood>): Promise<MealFood | undefined> {
    const [food] = await db.update(mealFoods).set(data).where(eq(mealFoods.id, id)).returning();
    return food || undefined;
  }

  async getCompletionsForWeek(foodIds: string[], weekStart: string): Promise<MealFoodCompletion[]> {
    if (foodIds.length === 0) return [];
    return db.select().from(mealFoodCompletions)
      .where(and(
        inArray(mealFoodCompletions.foodId, foodIds),
        eq(mealFoodCompletions.weekStart, weekStart)
      ));
  }

  async upsertCompletion(foodId: string, weekStart: string, data: { completed?: boolean; consumedGrams?: number }): Promise<MealFoodCompletion> {
    const existing = await db.select().from(mealFoodCompletions)
      .where(and(
        eq(mealFoodCompletions.foodId, foodId),
        eq(mealFoodCompletions.weekStart, weekStart)
      ));

    if (existing.length > 0) {
      const [updated] = await db.update(mealFoodCompletions)
        .set(data)
        .where(eq(mealFoodCompletions.id, existing[0].id))
        .returning();
      return updated;
    } else {
      const [created] = await db.insert(mealFoodCompletions)
        .values({
          foodId,
          weekStart,
          completed: data.completed ?? false,
          consumedGrams: data.consumedGrams ?? 0,
        })
        .returning();
      return created;
    }
  }

  // Body Compositions
  async getBodyCompositionsByClientId(clientId: string): Promise<BodyComposition[]> {
    return db.select().from(bodyCompositions).where(eq(bodyCompositions.clientId, clientId)).orderBy(desc(bodyCompositions.measuredAt));
  }

  async createBodyComposition(data: Partial<Omit<BodyComposition, "id" | "createdAt">> & { clientId: string; measuredAt: Date }): Promise<BodyComposition> {
    const [bc] = await db.insert(bodyCompositions).values(data).returning();
    return bc;
  }

  async deleteBodyComposition(id: string, clientId: string): Promise<void> {
    await db.delete(bodyCompositions).where(
      and(
        eq(bodyCompositions.id, id),
        eq(bodyCompositions.clientId, clientId),
        eq(bodyCompositions.source, "client")
      )
    );
  }

  // Appointments
  async getAppointmentsByClientId(clientId: string): Promise<Appointment[]> {
    return db.select().from(appointments).where(eq(appointments.clientId, clientId)).orderBy(asc(appointments.startTime));
  }

  async getNextAppointment(clientId: string): Promise<Appointment | undefined> {
    const now = new Date();
    const [appointment] = await db
      .select()
      .from(appointments)
      .where(and(eq(appointments.clientId, clientId), gte(appointments.startTime, now)))
      .orderBy(asc(appointments.startTime))
      .limit(1);
    return appointment || undefined;
  }

  async createAppointment(data: InsertAppointment): Promise<Appointment> {
    const [appointment] = await db.insert(appointments).values(data).returning();
    return appointment;
  }

  async updateAppointment(id: string, data: Partial<InsertAppointment>): Promise<Appointment | undefined> {
    const [appointment] = await db
      .update(appointments)
      .set(data)
      .where(eq(appointments.id, id))
      .returning();
    return appointment || undefined;
  }

  async deleteAppointment(id: string): Promise<void> {
    await db.delete(appointments).where(eq(appointments.id, id));
  }

  async getUpcomingAppointmentsForTrainer(trainerId: string, startDate: Date, endDate: Date): Promise<(Appointment & { clientName: string })[]> {
    const trainerClients = await this.getClientsByTrainerId(trainerId);
    if (trainerClients.length === 0) return [];
    
    const clientIds = trainerClients.map(c => c.id);
    const clientMap = new Map(trainerClients.map(c => [c.id, c.name]));
    
    const upcomingAppointments = await db
      .select()
      .from(appointments)
      .where(and(
        inArray(appointments.clientId, clientIds),
        gte(appointments.startTime, startDate),
        lt(appointments.startTime, endDate)
      ))
      .orderBy(asc(appointments.startTime));
    
    return upcomingAppointments.map(apt => ({
      ...apt,
      clientName: clientMap.get(apt.clientId) || "Unbekannt"
    }));
  }

  // Food Diary
  async getFoodDiaryByClientAndDate(clientId: string, date: string): Promise<FoodDiaryEntry[]> {
    return db.select().from(foodDiary).where(and(eq(foodDiary.clientId, clientId), eq(foodDiary.date, date)));
  }

  async getAllFoodDiaryByClientId(clientId: string): Promise<FoodDiaryEntry[]> {
    return db.select().from(foodDiary).where(eq(foodDiary.clientId, clientId)).orderBy(desc(foodDiary.date));
  }

  async createFoodDiaryEntry(data: InsertFoodDiaryEntry): Promise<FoodDiaryEntry> {
    const [entry] = await db.insert(foodDiary).values(data).returning();
    return entry;
  }

  // Training Plans
  async getTrainingPlansByTrainerId(trainerId: string): Promise<TrainingPlan[]> {
    return db.select().from(trainingPlans).where(eq(trainingPlans.trainerId, trainerId)).orderBy(desc(trainingPlans.createdAt));
  }

  async getTrainingPlanById(id: string): Promise<TrainingPlan | undefined> {
    const [plan] = await db.select().from(trainingPlans).where(eq(trainingPlans.id, id));
    return plan || undefined;
  }

  async createTrainingPlan(data: InsertTrainingPlan): Promise<TrainingPlan> {
    const [plan] = await db.insert(trainingPlans).values(data).returning();
    return plan;
  }

  async updateTrainingPlan(id: string, data: Partial<TrainingPlan>): Promise<TrainingPlan | undefined> {
    const [plan] = await db.update(trainingPlans).set(data).where(eq(trainingPlans.id, id)).returning();
    return plan || undefined;
  }

  async deleteTrainingPlan(id: string): Promise<void> {
    await db.delete(trainingPlans).where(eq(trainingPlans.id, id));
  }

  // Client Training Plans
  async getClientTrainingPlansByClientId(clientId: string): Promise<(ClientTrainingPlan & { planName: string; planDescription: string | null })[]> {
    const plans = await db
      .select({
        id: clientTrainingPlans.id,
        clientId: clientTrainingPlans.clientId,
        trainingPlanId: clientTrainingPlans.trainingPlanId,
        totalSessions: clientTrainingPlans.totalSessions,
        remainingSessions: clientTrainingPlans.remainingSessions,
        status: clientTrainingPlans.status,
        assignedAt: clientTrainingPlans.assignedAt,
        deactivatedAt: clientTrainingPlans.deactivatedAt,
        planName: trainingPlans.name,
        planDescription: trainingPlans.description,
      })
      .from(clientTrainingPlans)
      .innerJoin(trainingPlans, eq(clientTrainingPlans.trainingPlanId, trainingPlans.id))
      .where(eq(clientTrainingPlans.clientId, clientId))
      .orderBy(desc(clientTrainingPlans.assignedAt));
    return plans;
  }

  async getActiveClientTrainingPlan(clientId: string): Promise<(ClientTrainingPlan & { planName: string; planDescription: string | null }) | undefined> {
    const [plan] = await db
      .select({
        id: clientTrainingPlans.id,
        clientId: clientTrainingPlans.clientId,
        trainingPlanId: clientTrainingPlans.trainingPlanId,
        totalSessions: clientTrainingPlans.totalSessions,
        remainingSessions: clientTrainingPlans.remainingSessions,
        status: clientTrainingPlans.status,
        assignedAt: clientTrainingPlans.assignedAt,
        deactivatedAt: clientTrainingPlans.deactivatedAt,
        planName: trainingPlans.name,
        planDescription: trainingPlans.description,
      })
      .from(clientTrainingPlans)
      .innerJoin(trainingPlans, eq(clientTrainingPlans.trainingPlanId, trainingPlans.id))
      .where(and(eq(clientTrainingPlans.clientId, clientId), eq(clientTrainingPlans.status, "active")));
    return plan || undefined;
  }

  async getClientTrainingPlanById(id: string): Promise<ClientTrainingPlan | undefined> {
    const [plan] = await db.select().from(clientTrainingPlans).where(eq(clientTrainingPlans.id, id));
    return plan || undefined;
  }

  async assignTrainingPlanToClient(clientId: string, trainingPlanId: string): Promise<ClientTrainingPlan> {
    const plan = await this.getTrainingPlanById(trainingPlanId);
    if (!plan) throw new Error("Training plan not found");
    
    const [clientPlan] = await db
      .insert(clientTrainingPlans)
      .values({
        clientId,
        trainingPlanId,
        totalSessions: plan.totalSessions,
        remainingSessions: plan.totalSessions,
        status: "active",
      })
      .returning();
    return clientPlan;
  }

  async updateClientTrainingPlan(id: string, data: Partial<ClientTrainingPlan>): Promise<ClientTrainingPlan | undefined> {
    const [plan] = await db.update(clientTrainingPlans).set(data).where(eq(clientTrainingPlans.id, id)).returning();
    return plan || undefined;
  }

  async getClientsWithTrainingPlan(trainingPlanId: string): Promise<{ clientId: string; clientName: string; remainingSessions: number; status: string }[]> {
    const results = await db
      .select({
        clientId: clients.id,
        clientName: clients.name,
        remainingSessions: clientTrainingPlans.remainingSessions,
        status: clientTrainingPlans.status,
      })
      .from(clientTrainingPlans)
      .innerJoin(clients, eq(clientTrainingPlans.clientId, clients.id))
      .where(eq(clientTrainingPlans.trainingPlanId, trainingPlanId));
    return results;
  }

  // Training Plan Sessions
  async getSessionsByClientTrainingPlanId(clientTrainingPlanId: string): Promise<TrainingPlanSession[]> {
    return db
      .select()
      .from(trainingPlanSessions)
      .where(eq(trainingPlanSessions.clientTrainingPlanId, clientTrainingPlanId))
      .orderBy(desc(trainingPlanSessions.completedAt));
  }

  async createTrainingPlanSession(data: InsertTrainingPlanSession): Promise<TrainingPlanSession> {
    const [session] = await db.insert(trainingPlanSessions).values(data).returning();
    return session;
  }

  async markSessionComplete(clientTrainingPlanId: string, completedBy: string, appointmentId?: string, notes?: string): Promise<TrainingPlanSession> {
    const clientPlan = await this.getClientTrainingPlanById(clientTrainingPlanId);
    if (!clientPlan) throw new Error("Client training plan not found");
    if (clientPlan.remainingSessions <= 0) throw new Error("No sessions remaining");
    
    // Create session record
    const session = await this.createTrainingPlanSession({
      clientTrainingPlanId,
      completedBy,
      appointmentId: appointmentId || null,
      notes: notes || null,
    });
    
    // Decrement remaining sessions
    const newRemaining = clientPlan.remainingSessions - 1;
    const updateData: Partial<ClientTrainingPlan> = {
      remainingSessions: newRemaining,
    };
    
    // Mark as completed if no sessions left
    if (newRemaining <= 0) {
      updateData.status = "completed";
      updateData.deactivatedAt = new Date();
    }
    
    await this.updateClientTrainingPlan(clientTrainingPlanId, updateData);
    
    return session;
  }
}

export const storage = new DatabaseStorage();
