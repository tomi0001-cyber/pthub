import type { Express } from "express";
import { createServer, type Server } from "node:http";
import path from "node:path";
import fs from "node:fs";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import { storage } from "./storage";
import { db } from "./db";
import { clientTrainingPlans, clients } from "@shared/schema";
import { eq } from "drizzle-orm";

function getWeekStart(date: Date): string {
  const d = new Date(date);
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  d.setDate(diff);
  return d.toISOString().split("T")[0];
}

// Configure multer for logo uploads
const uploadsDir = path.join(process.cwd(), "server", "uploads");
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const logoStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    const ext = path.extname(file.originalname) || ".png";
    cb(null, `logo-${uniqueSuffix}${ext}`);
  },
});

const uploadLogo = multer({
  storage: logoStorage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    const allowedTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed."));
    }
  },
});

const JWT_SECRET = process.env.SESSION_SECRET || "trainerhub-secret-key";

function generateToken(userId: string, userType: "trainer" | "client"): string {
  return jwt.sign({ userId, userType }, JWT_SECRET, { expiresIn: "30d" });
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Trainer Authentication
  app.post("/api/trainers/register", async (req, res) => {
    try {
      const { email, password, name } = req.body;
      
      if (!email || !password || !name) {
        return res.status(400).json({ message: "Alle Felder sind erforderlich" });
      }

      const existing = await storage.getTrainerByEmail(email);
      if (existing) {
        return res.status(400).json({ message: "E-Mail ist bereits registriert" });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      const trainer = await storage.createTrainer({
        email,
        password: hashedPassword,
        name,
      });

      const token = generateToken(trainer.id, "trainer");
      res.json({ trainer: { ...trainer, password: undefined }, token });
    } catch (error) {
      console.error("Register error:", error);
      res.status(500).json({ message: "Registrierung fehlgeschlagen" });
    }
  });

  app.post("/api/trainers/login", async (req, res) => {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ message: "E-Mail und Passwort erforderlich" });
      }

      const trainer = await storage.getTrainerByEmail(email);
      if (!trainer) {
        return res.status(401).json({ message: "Ungültige Anmeldedaten" });
      }

      const validPassword = await bcrypt.compare(password, trainer.password);
      if (!validPassword) {
        return res.status(401).json({ message: "Ungültige Anmeldedaten" });
      }

      const token = generateToken(trainer.id, "trainer");
      res.json({ trainer: { ...trainer, password: undefined }, token });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Anmeldung fehlgeschlagen" });
    }
  });

  // Client Authentication
  app.post("/api/clients/login", async (req, res) => {
    try {
      const { accessCode } = req.body;

      if (!accessCode) {
        return res.status(400).json({ message: "Zugangscode erforderlich" });
      }

      const client = await storage.getClientByAccessCode(accessCode);
      if (!client) {
        return res.status(401).json({ message: "Ungültiger Zugangscode" });
      }

      const trainer = await storage.getTrainerById(client.trainerId);
      const token = generateToken(client.id, "client");

      res.json({
        client,
        trainer: trainer ? {
          name: trainer.name,
          logoUrl: trainer.logoUrl,
          primaryColor: trainer.primaryColor,
        } : null,
        token,
      });
    } catch (error) {
      console.error("Client login error:", error);
      res.status(500).json({ message: "Anmeldung fehlgeschlagen" });
    }
  });

  // Serve uploaded files
  app.use("/uploads", (await import("express")).default.static(uploadsDir));

  // Upload trainer logo
  app.post("/api/trainers/:trainerId/upload-logo", uploadLogo.single("logo"), async (req, res) => {
    try {
      const trainerId = req.params.trainerId as string;
      const file = req.file;

      if (!file) {
        return res.status(400).json({ message: "Keine Datei hochgeladen" });
      }

      // Build the URL for the uploaded file
      const logoUrl = `/uploads/${file.filename}`;

      // Update trainer's logoUrl in database
      const trainer = await storage.updateTrainer(trainerId, { logoUrl });
      if (!trainer) {
        // Delete the uploaded file if trainer not found
        fs.unlinkSync(file.path);
        return res.status(404).json({ message: "Trainer nicht gefunden" });
      }

      res.json({ logoUrl, trainer: { ...trainer, password: undefined } });
    } catch (error) {
      console.error("Upload logo error:", error);
      res.status(500).json({ message: "Logo-Upload fehlgeschlagen" });
    }
  });

  // Update trainer profile
  app.patch("/api/trainers/:trainerId", async (req, res) => {
    try {
      const { trainerId } = req.params;
      const { studioName, primaryColor, logoUrl } = req.body;

      const updateData: { studioName?: string; primaryColor?: string; logoUrl?: string } = {};
      if (studioName !== undefined) updateData.studioName = studioName;
      if (primaryColor !== undefined) updateData.primaryColor = primaryColor;
      if (logoUrl !== undefined) updateData.logoUrl = logoUrl;

      const trainer = await storage.updateTrainer(trainerId, updateData);
      if (!trainer) {
        return res.status(404).json({ message: "Trainer nicht gefunden" });
      }

      res.json({ trainer: { ...trainer, password: undefined } });
    } catch (error) {
      console.error("Update trainer error:", error);
      res.status(500).json({ message: "Aktualisierung fehlgeschlagen" });
    }
  });

  // Get trainer's clients
  app.get("/api/trainers/:trainerId/clients", async (req, res) => {
    try {
      const { trainerId } = req.params;
      const clients = await storage.getClientsByTrainerId(trainerId);

      const clientsWithDetails = await Promise.all(
        clients.map(async (client) => {
          const nextAppt = await storage.getNextAppointment(client.id);
          const activePlan = await storage.getActiveClientTrainingPlan(client.id);
          return {
            id: client.id,
            name: client.name,
            isArchived: client.isArchived || false,
            nextAppointment: nextAppt
              ? new Date(nextAppt.startTime).toLocaleDateString("de-DE", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : undefined,
            adherencePercentage: Math.floor(Math.random() * 30) + 70, // Placeholder
            activePlan: activePlan ? {
              name: activePlan.planName,
              remainingSessions: activePlan.remainingSessions,
              totalSessions: activePlan.totalSessions,
            } : null,
          };
        })
      );

      res.json(clientsWithDetails);
    } catch (error) {
      console.error("Get clients error:", error);
      res.status(500).json({ message: "Fehler beim Laden der Kunden" });
    }
  });

  // Create client
  app.post("/api/clients", async (req, res) => {
    try {
      const { trainerId, name, email, phone } = req.body;

      if (!trainerId || !name) {
        return res.status(400).json({ message: "Trainer-ID und Name erforderlich" });
      }

      const client = await storage.createClient({ trainerId, name, email, phone });
      res.json({ client });
    } catch (error) {
      console.error("Create client error:", error);
      res.status(500).json({ message: "Kunde konnte nicht erstellt werden" });
    }
  });

  // Get client details
  app.get("/api/clients/:clientId", async (req, res) => {
    try {
      const { clientId } = req.params;
      const client = await storage.getClientById(clientId);

      if (!client) {
        return res.status(404).json({ message: "Kunde nicht gefunden" });
      }

      const mealPlans = await storage.getMealPlansByClientId(clientId);
      const bodyComps = await storage.getBodyCompositionsByClientId(clientId);
      const appointments = await storage.getAppointmentsByClientId(clientId);

      res.json({
        id: client.id,
        name: client.name,
        email: client.email,
        phone: client.phone,
        accessCode: client.accessCode,
        isArchived: client.isArchived || false,
        hasMealPlan: mealPlans.length > 0,
        hasBodyComposition: bodyComps.length > 0,
        appointmentsCount: appointments.filter(a => new Date(a.startTime) >= new Date()).length,
      });
    } catch (error) {
      console.error("Get client error:", error);
      res.status(500).json({ message: "Fehler beim Laden des Kunden" });
    }
  });

  // Archive/Unarchive client
  app.patch("/api/clients/:clientId/archive", async (req, res) => {
    try {
      const { clientId } = req.params;
      const { isArchived } = req.body;

      const client = await storage.updateClient(clientId, { isArchived });
      if (!client) {
        return res.status(404).json({ message: "Kunde nicht gefunden" });
      }

      res.json({ client });
    } catch (error) {
      console.error("Archive client error:", error);
      res.status(500).json({ message: "Archivierung fehlgeschlagen" });
    }
  });

  // Delete client
  app.delete("/api/clients/:clientId", async (req, res) => {
    try {
      const { clientId } = req.params;

      const client = await storage.getClientById(clientId);
      if (!client) {
        return res.status(404).json({ message: "Kunde nicht gefunden" });
      }

      await storage.deleteClient(clientId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete client error:", error);
      res.status(500).json({ message: "Löschen fehlgeschlagen" });
    }
  });

  // Get client's meal plan for a day
  app.get("/api/clients/:clientId/meal-plan/day/:dayNumber", async (req, res) => {
    try {
      const { clientId, dayNumber } = req.params;
      const mealPlans = await storage.getMealPlansByClientId(clientId);

      if (mealPlans.length === 0) {
        return res.json({
          dayNumber: parseInt(dayNumber),
          totalCalories: 0,
          totalProtein: 0,
          totalCarbs: 0,
          totalFat: 0,
          meals: [],
          consumedCalories: 0,
          consumedProtein: 0,
          consumedCarbs: 0,
          consumedFat: 0,
        });
      }

      const currentPlan = mealPlans[0];
      const dayData = await storage.getMealPlanDayByNumber(currentPlan.id, parseInt(dayNumber));

      if (!dayData) {
        return res.json({
          dayNumber: parseInt(dayNumber),
          totalCalories: 2000,
          totalProtein: 150,
          totalCarbs: 200,
          totalFat: 60,
          meals: [],
          consumedCalories: 0,
          consumedProtein: 0,
          consumedCarbs: 0,
          consumedFat: 0,
        });
      }

      const weekStart = getWeekStart(new Date());

      const mealsData = await storage.getMealsByDayId(dayData.id);
      const allFoods: { mealId: string; foods: any[] }[] = [];
      for (const meal of mealsData) {
        const foods = await storage.getMealFoodsByMealId(meal.id);
        allFoods.push({ mealId: meal.id, foods });
      }

      const allFoodIds = allFoods.flatMap((m) => m.foods.map((f) => f.id));
      const completions = await storage.getCompletionsForWeek(allFoodIds, weekStart);
      const completionMap = new Map(completions.map((c) => [c.foodId, c]));

      const mealsWithFoods = allFoods.map((mealData) => {
        const meal = mealsData.find((m) => m.id === mealData.mealId)!;
        return {
          id: meal.id,
          mealType: meal.mealType,
          foods: mealData.foods.map((f) => {
            const completion = completionMap.get(f.id);
            return {
              id: f.id,
              name: f.name,
              amount: f.amount,
              calories: f.calories,
              protein: f.protein,
              carbs: f.carbs,
              fat: f.fat,
              completed: completion ? (completion.completed || false) : false,
              consumedGrams: completion ? (completion.consumedGrams || 0) : 0,
            };
          }),
        };
      });

      const completedFoods = mealsWithFoods.flatMap((m) => m.foods.filter((f) => f.completed));
      const consumedCalories = completedFoods.reduce((sum, f) => sum + (f.calories || 0), 0);
      const consumedProtein = completedFoods.reduce((sum, f) => sum + (f.protein || 0), 0);
      const consumedCarbs = completedFoods.reduce((sum, f) => sum + (f.carbs || 0), 0);
      const consumedFat = completedFoods.reduce((sum, f) => sum + (f.fat || 0), 0);

      res.json({
        dayNumber: dayData.dayNumber,
        totalCalories: dayData.totalCalories || 2000,
        totalProtein: dayData.totalProtein || 150,
        totalCarbs: dayData.totalCarbs || 200,
        totalFat: dayData.totalFat || 60,
        meals: mealsWithFoods,
        consumedCalories,
        consumedProtein,
        consumedCarbs,
        consumedFat,
      });
    } catch (error) {
      console.error("Get meal plan day error:", error);
      res.status(500).json({ message: "Fehler beim Laden des Ernährungsplans" });
    }
  });

  // Update meal food (toggle completed or update grams) - uses weekly completions
  app.patch("/api/meal-foods/:foodId", async (req, res) => {
    try {
      const { foodId } = req.params;
      const { completed, consumedGrams } = req.body;

      const weekStart = getWeekStart(new Date());
      const updateData: { completed?: boolean; consumedGrams?: number } = {};
      if (completed !== undefined) updateData.completed = completed;
      if (consumedGrams !== undefined) updateData.consumedGrams = consumedGrams;

      const updated = await storage.upsertCompletion(foodId, weekStart, updateData);
      if (!updated) {
        return res.status(404).json({ message: "Lebensmittel nicht gefunden" });
      }

      res.json(updated);
    } catch (error) {
      console.error("Update meal food error:", error);
      res.status(500).json({ message: "Aktualisierung fehlgeschlagen" });
    }
  });

  // Get client's appointments
  app.get("/api/clients/:clientId/appointments", async (req, res) => {
    try {
      const { clientId } = req.params;
      const appts = await storage.getAppointmentsByClientId(clientId);
      
      const futureAppts = appts.filter((a) => new Date(a.startTime) >= new Date());
      res.json(futureAppts);
    } catch (error) {
      console.error("Get appointments error:", error);
      res.status(500).json({ message: "Fehler beim Laden der Termine" });
    }
  });

  // Create appointment
  app.post("/api/appointments", async (req, res) => {
    try {
      const { clientId, title, description, startTime, endTime, location } = req.body;

      if (!clientId || !title || !startTime) {
        return res.status(400).json({ message: "Pflichtfelder fehlen" });
      }

      const appointment = await storage.createAppointment({
        clientId,
        title,
        description,
        startTime: new Date(startTime),
        endTime: endTime ? new Date(endTime) : undefined,
        location,
      });

      res.json({ appointment });
    } catch (error) {
      console.error("Create appointment error:", error);
      res.status(500).json({ message: "Termin konnte nicht erstellt werden" });
    }
  });

  // Update appointment
  app.patch("/api/appointments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      const { title, startTime, endTime, location } = req.body;
      
      const updateData: any = {};
      if (title !== undefined) updateData.title = title;
      if (startTime !== undefined) updateData.startTime = new Date(startTime);
      if (endTime !== undefined) updateData.endTime = endTime ? new Date(endTime) : null;
      if (location !== undefined) updateData.location = location;

      const appointment = await storage.updateAppointment(id, updateData);
      if (!appointment) {
        return res.status(404).json({ message: "Termin nicht gefunden" });
      }
      res.json({ appointment });
    } catch (error) {
      console.error("Update appointment error:", error);
      res.status(500).json({ message: "Termin konnte nicht aktualisiert werden" });
    }
  });

  // Delete appointment
  app.delete("/api/appointments/:id", async (req, res) => {
    try {
      const { id } = req.params;
      await storage.deleteAppointment(id);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete appointment error:", error);
      res.status(500).json({ message: "Termin konnte nicht gelöscht werden" });
    }
  });

  // Get trainer's upcoming appointments with adherence data
  app.get("/api/trainers/:trainerId/notifications", async (req, res) => {
    try {
      const { trainerId } = req.params;
      
      // Get tomorrow's date range
      const now = new Date();
      const tomorrow = new Date(now);
      tomorrow.setDate(tomorrow.getDate() + 1);
      tomorrow.setHours(0, 0, 0, 0);
      
      const dayAfterTomorrow = new Date(tomorrow);
      dayAfterTomorrow.setDate(dayAfterTomorrow.getDate() + 1);
      
      // Get tomorrow's appointments
      const tomorrowAppointments = await storage.getUpcomingAppointmentsForTrainer(trainerId, tomorrow, dayAfterTomorrow);
      
      // Get today's and all future appointments
      const todayStart = new Date(now);
      todayStart.setHours(0, 0, 0, 0);
      const futureEnd = new Date(now);
      futureEnd.setDate(futureEnd.getDate() + 30);
      const allUpcoming = await storage.getUpcomingAppointmentsForTrainer(trainerId, todayStart, futureEnd);
      
      // Calculate adherence for each client with upcoming appointments
      const clientIds = [...new Set(allUpcoming.map(a => a.clientId))];
      const adherenceData: Record<string, { daysTracked: number; totalDays: number; avgCalories: number; avgProtein: number }> = {};
      
      for (const clientId of clientIds) {
        const diaryEntries = await storage.getAllFoodDiaryByClientId(clientId);
        const uniqueDates = [...new Set(diaryEntries.map(e => e.date))];
        const last7Days = 7;
        
        let totalCalories = 0;
        let totalProtein = 0;
        diaryEntries.forEach(e => {
          totalCalories += e.calories || 0;
          totalProtein += e.protein || 0;
        });
        
        adherenceData[clientId] = {
          daysTracked: uniqueDates.length,
          totalDays: last7Days,
          avgCalories: diaryEntries.length > 0 ? Math.round(totalCalories / Math.max(uniqueDates.length, 1)) : 0,
          avgProtein: diaryEntries.length > 0 ? Math.round(totalProtein / Math.max(uniqueDates.length, 1)) : 0,
        };
      }
      
      // Enrich appointments with adherence data
      const enrichedTomorrow = tomorrowAppointments.map(apt => ({
        ...apt,
        adherence: adherenceData[apt.clientId] || { daysTracked: 0, totalDays: 7, avgCalories: 0, avgProtein: 0 }
      }));
      
      const enrichedAll = allUpcoming.map(apt => ({
        ...apt,
        adherence: adherenceData[apt.clientId] || { daysTracked: 0, totalDays: 7, avgCalories: 0, avgProtein: 0 }
      }));
      
      res.json({
        tomorrowAppointments: enrichedTomorrow,
        allUpcoming: enrichedAll,
        todayDate: now.toISOString().split('T')[0],
        tomorrowDate: tomorrow.toISOString().split('T')[0]
      });
    } catch (error) {
      console.error("Get trainer notifications error:", error);
      res.status(500).json({ message: "Fehler beim Laden der Benachrichtigungen" });
    }
  });

  // Get client profile data
  app.get("/api/clients/:clientId/profile", async (req, res) => {
    try {
      const { clientId } = req.params;
      
      const nextAppt = await storage.getNextAppointment(clientId);
      const bodyComps = await storage.getBodyCompositionsByClientId(clientId);
      const latestBody = bodyComps[0];

      res.json({
        weeklyCaloriesAvg: 1850,
        weeklyProteinAvg: 142,
        targetCalories: 2000,
        targetProtein: 150,
        adherencePercentage: 85,
        nextAppointment: nextAppt
          ? {
              id: nextAppt.id,
              title: nextAppt.title,
              startTime: nextAppt.startTime,
              location: nextAppt.location,
            }
          : undefined,
        bodyComposition: latestBody
          ? {
              weight: latestBody.weight,
              bodyFatPercentage: latestBody.bodyFatPercentage,
              muscleMass: latestBody.muscleMass,
              measuredAt: latestBody.measuredAt,
            }
          : undefined,
      });
    } catch (error) {
      console.error("Get profile error:", error);
      res.status(500).json({ message: "Fehler beim Laden des Profils" });
    }
  });

  // Create body composition (trainer entry)
  app.post("/api/body-compositions", async (req, res) => {
    try {
      const { clientId, weight, bodyFatPercentage, muscleMass, waterPercentage, bmi, measuredAt, pdfUrl } = req.body;

      if (!clientId || !weight) {
        return res.status(400).json({ message: "Kunde und Gewicht erforderlich" });
      }

      const bc = await storage.createBodyComposition({
        clientId,
        weight,
        bodyFatPercentage,
        muscleMass,
        waterPercentage,
        bmi,
        measuredAt: new Date(measuredAt),
        pdfUrl,
        source: "trainer",
      });

      res.json({ bodyComposition: bc });
    } catch (error) {
      console.error("Create body composition error:", error);
      res.status(500).json({ message: "Körperanalyse konnte nicht gespeichert werden" });
    }
  });

  // Create client weight entry
  app.post("/api/clients/:clientId/weight", async (req, res) => {
    try {
      const { clientId } = req.params;
      const { weight, measuredAt } = req.body;

      if (!weight) {
        return res.status(400).json({ message: "Gewicht erforderlich" });
      }

      const bc = await storage.createBodyComposition({
        clientId,
        weight: parseFloat(weight),
        measuredAt: new Date(measuredAt),
        source: "client",
      });

      res.json({ bodyComposition: bc });
    } catch (error) {
      console.error("Create client weight error:", error);
      res.status(500).json({ message: "Gewicht konnte nicht gespeichert werden" });
    }
  });

  // Delete client weight entry
  app.delete("/api/clients/:clientId/weight/:id", async (req, res) => {
    try {
      const { clientId, id } = req.params;
      
      await storage.deleteBodyComposition(id, clientId);
      
      res.json({ success: true });
    } catch (error) {
      console.error("Delete client weight error:", error);
      res.status(500).json({ message: "Gewicht konnte nicht gelöscht werden" });
    }
  });

  // Get body composition history for a client
  app.get("/api/clients/:clientId/body-compositions", async (req, res) => {
    try {
      const { clientId } = req.params;
      const bodyCompositions = await storage.getBodyCompositionsByClientId(clientId);
      
      // Sort by measured date descending
      bodyCompositions.sort((a, b) => 
        new Date(b.measuredAt).getTime() - new Date(a.measuredAt).getTime()
      );
      
      res.json(bodyCompositions);
    } catch (error) {
      console.error("Get body compositions error:", error);
      res.status(500).json({ message: "Fehler beim Laden der Körperanalysen" });
    }
  });

  // Add food diary entry
  app.post("/api/food-diary", async (req, res) => {
    try {
      const entry = await storage.createFoodDiaryEntry(req.body);
      res.json({ entry });
    } catch (error) {
      console.error("Create food diary error:", error);
      res.status(500).json({ message: "Eintrag konnte nicht erstellt werden" });
    }
  });

  // Get recent unique food entries for quick-add
  app.get("/api/clients/:clientId/food-diary/recent", async (req, res) => {
    try {
      const { clientId } = req.params;
      const entries = await storage.getAllFoodDiaryByClientId(clientId);
      
      const uniqueFoodsMap = new Map<string, typeof entries[0]>();
      entries.forEach(entry => {
        if (!uniqueFoodsMap.has(entry.name)) {
          uniqueFoodsMap.set(entry.name, entry);
        }
      });
      
      const recentFoods = Array.from(uniqueFoodsMap.values())
        .slice(0, 10)
        .map(entry => {
          const gramMatch = entry.amount?.match(/(\d+(?:[.,]\d+)?)/);
          const grams = gramMatch ? parseFloat(gramMatch[1].replace(",", ".")) : 100;
          const ratio = grams / 100;
          return {
            id: entry.id,
            name: entry.name,
            lastAmount: entry.amount,
            lastGrams: grams,
            caloriesPer100g: ratio > 0 ? Math.round((entry.calories || 0) / ratio * 10) / 10 : 0,
            proteinPer100g: ratio > 0 ? Math.round((entry.protein || 0) / ratio * 10) / 10 : 0,
            carbsPer100g: ratio > 0 ? Math.round((entry.carbs || 0) / ratio * 10) / 10 : 0,
            fatPer100g: ratio > 0 ? Math.round((entry.fat || 0) / ratio * 10) / 10 : 0,
          };
        });
      
      res.json(recentFoods);
    } catch (error) {
      console.error("Get recent foods error:", error);
      res.status(500).json({ message: "Fehler beim Laden" });
    }
  });

  // Export food diary as CSV
  app.get("/api/clients/:clientId/food-diary/export", async (req, res) => {
    try {
      const { clientId } = req.params;
      const client = await storage.getClientById(clientId);
      const entries = await storage.getAllFoodDiaryByClientId(clientId);
      
      const clientName = client?.name || "Unbekannt";
      const filename = `ernaehrungstagebuch_${clientName.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`;
      
      const csvHeader = "Datum;Mahlzeit;Lebensmittel;Menge;Kalorien (kcal);Protein (g);Kohlenhydrate (g);Fett (g)\n";
      const csvRows = entries.map(entry => {
        const date = entry.date;
        const mealType = entry.mealType || "";
        const name = entry.name.replace(/;/g, ",");
        const amount = entry.amount || "";
        const calories = entry.calories?.toFixed(1) || "0";
        const protein = entry.protein?.toFixed(1) || "0";
        const carbs = entry.carbs?.toFixed(1) || "0";
        const fat = entry.fat?.toFixed(1) || "0";
        return `${date};${mealType};${name};${amount};${calories};${protein};${carbs};${fat}`;
      }).join("\n");
      
      const csv = csvHeader + csvRows;
      
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      res.send("\uFEFF" + csv);
    } catch (error) {
      console.error("Export food diary error:", error);
      res.status(500).json({ message: "Export fehlgeschlagen" });
    }
  });

  // Get food diary entries for a client on a specific date
  app.get("/api/clients/:clientId/food-diary/:date", async (req, res) => {
    try {
      const { clientId, date } = req.params;
      const entries = await storage.getFoodDiaryByClientAndDate(clientId, date);
      res.json(entries);
    } catch (error) {
      console.error("Get food diary error:", error);
      res.status(500).json({ message: "Fehler beim Laden der eigenen Einträge" });
    }
  });

  // Get all food diary entries for a client (for trainer view)
  // Includes both own entries and completed meal plan items
  app.get("/api/clients/:clientId/food-diary", async (req, res) => {
    try {
      const { clientId } = req.params;
      
      // Get own food diary entries
      const ownEntries = await storage.getAllFoodDiaryByClientId(clientId);
      
      // Get completed meal plan items
      const completedMealFoods = await storage.getAllCompletedMealFoodsByClientId(clientId);
      
      // Combine and format all entries
      const allEntries = [
        ...ownEntries.map(e => ({
          id: e.id,
          name: e.name,
          amount: e.amount,
          calories: e.calories,
          protein: e.protein,
          carbs: e.carbs,
          fat: e.fat,
          date: e.date,
          mealType: e.mealType,
          source: 'own' as const,
        })),
        ...completedMealFoods.map(item => ({
          id: item.food.id,
          name: item.food.name,
          amount: item.food.consumedGrams ? `${item.food.consumedGrams}g` : item.food.amount,
          calories: item.food.calories,
          protein: item.food.protein,
          carbs: item.food.carbs,
          fat: item.food.fat,
          date: item.date,
          mealType: item.food.mealType,
          source: 'mealplan' as const,
        })),
      ];
      
      // Sort by date descending
      allEntries.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      
      res.json(allEntries);
    } catch (error) {
      console.error("Get all food diary error:", error);
      res.status(500).json({ message: "Fehler beim Laden der Einträge" });
    }
  });

  // Get meal plan for editing
  app.get("/api/clients/:clientId/meal-plan/edit", async (req, res) => {
    try {
      const { clientId } = req.params;
      const mealPlans = await storage.getMealPlansByClientId(clientId);

      if (mealPlans.length === 0) {
        return res.json({ days: null });
      }

      const currentPlan = mealPlans[0];
      const days = [];

      for (let dayNum = 1; dayNum <= 7; dayNum++) {
        const dayData = await storage.getMealPlanDayByNumber(currentPlan.id, dayNum);
        if (dayData) {
          const mealsData = await storage.getMealsByDayId(dayData.id);
          const meals = await Promise.all(
            mealsData.map(async (meal) => {
              const foods = await storage.getMealFoodsByMealId(meal.id);
              return {
                id: meal.id,
                mealType: meal.mealType,
                foods: foods.map((f) => ({
                  id: f.id,
                  name: f.name,
                  amount: f.amount || "",
                  calories: f.calories || 0,
                  protein: f.protein || 0,
                  carbs: f.carbs || 0,
                  fat: f.fat || 0,
                })),
              };
            })
          );
          days.push({ dayNumber: dayNum, meals });
        }
      }

      res.json({ days });
    } catch (error) {
      console.error("Get meal plan for edit error:", error);
      res.status(500).json({ message: "Fehler beim Laden des Ernährungsplans" });
    }
  });

  // Save meal plan from editor
  app.post("/api/clients/:clientId/meal-plan", async (req, res) => {
    try {
      const { clientId } = req.params;
      const { days } = req.body;

      if (!days || !Array.isArray(days)) {
        return res.status(400).json({ message: "Ungültige Daten" });
      }

      // Delete existing meal plan
      await storage.deleteMealPlansByClientId(clientId);

      // Create new meal plan
      const mealPlan = await storage.createMealPlan(clientId, "Ernährungsplan");

      for (const dayData of days) {
        let totalCalories = 0, totalProtein = 0, totalCarbs = 0, totalFat = 0;
        
        dayData.meals.forEach((meal: any) => {
          meal.foods.forEach((food: any) => {
            totalCalories += food.calories || 0;
            totalProtein += food.protein || 0;
            totalCarbs += food.carbs || 0;
            totalFat += food.fat || 0;
          });
        });

        const day = await storage.createMealPlanDay({
          mealPlanId: mealPlan.id,
          dayNumber: dayData.dayNumber,
          totalCalories,
          totalProtein,
          totalCarbs,
          totalFat,
        });

        for (const mealData of dayData.meals) {
          if (mealData.foods.length > 0) {
            const meal = await storage.createMeal({
              mealPlanDayId: day.id,
              mealType: mealData.mealType,
              name: mealData.mealType,
            });

            for (const food of mealData.foods) {
              await storage.createMealFood({
                mealId: meal.id,
                name: food.name,
                amount: food.amount,
                calories: food.calories || 0,
                protein: food.protein || 0,
                carbs: food.carbs || 0,
                fat: food.fat || 0,
                completed: false,
              });
            }
          }
        }
      }

      res.json({ success: true, mealPlan });
    } catch (error) {
      console.error("Save meal plan error:", error);
      res.status(500).json({ message: "Ernährungsplan konnte nicht gespeichert werden" });
    }
  });

  // Upload meal plan (simplified - stores as a sample plan)
  app.post("/api/meal-plans/upload", async (req, res) => {
    try {
      const { clientId } = req.body;

      if (!clientId) {
        return res.status(400).json({ message: "Client ID erforderlich" });
      }

      // Create a sample meal plan based on the PDF structure
      const mealPlan = await storage.createMealPlan(clientId, "Ernährungsplan");

      // Sample data from the provided PDF
      const sampleDays = [
        {
          dayNumber: 1,
          totalCalories: 1992,
          totalProtein: 153.5,
          totalCarbs: 200.3,
          totalFat: 60.2,
          meals: [
            {
              mealType: "Frühstück",
              foods: [
                { name: "Bio Haferflocken (Kölln)", amount: "65g", calories: 237, protein: 8.4, carbs: 50.3, fat: 4.2 },
                { name: "Beerenmix", amount: "150g", calories: 75, protein: 1.5, carbs: 15.0, fat: 0.4 },
                { name: "ESN Designer Whey (Schoko)", amount: "30g", calories: 112, protein: 21.9, carbs: 1.4, fat: 1.5 },
                { name: "Bio Leinsamen", amount: "20g", calories: 96, protein: 4.4, carbs: 16.6, fat: 7 },
              ],
            },
            {
              mealType: "Snack 1",
              foods: [
                { name: "ESN Designer Bar", amount: "1 Riegel", calories: 174, protein: 14, carbs: 18.1, fat: 7.7 },
              ],
            },
            {
              mealType: "Mittagessen",
              foods: [
                { name: "Reis (roh)", amount: "100g", calories: 356, protein: 7.4, carbs: 77.2, fat: 0.6 },
                { name: "Hähnchenbrust Filet", amount: "150g", calories: 256, protein: 48.1, carbs: 0, fat: 5.6 },
                { name: "Brokkoli", amount: "150g", calories: 51, protein: 4.2, carbs: 10.5, fat: 0.6 },
                { name: "Olivenöl", amount: "10g", calories: 90, protein: 0, carbs: 0, fat: 10 },
              ],
            },
            {
              mealType: "Snack 2",
              foods: [
                { name: "High Protein Pudding (REWE)", amount: "200g", calories: 152, protein: 20, carbs: 10.2, fat: 3 },
              ],
            },
            {
              mealType: "Abendessen",
              foods: [
                { name: "Bio Eier", amount: "3 Stück", calories: 279, protein: 23.6, carbs: 1.0, fat: 20.2 },
              ],
            },
          ],
        },
        {
          dayNumber: 2,
          totalCalories: 1900,
          totalProtein: 166,
          totalCarbs: 187,
          totalFat: 50,
          meals: [
            {
              mealType: "Mittagessen",
              foods: [
                { name: "Kartoffeln (roh)", amount: "450g", calories: 350, protein: 9.1, carbs: 77.3, fat: 0.5 },
                { name: "Rindertatar", amount: "250g", calories: 295, protein: 45.2, carbs: 0, fat: 10.8 },
                { name: "Brokkoli", amount: "150g", calories: 51, protein: 4.2, carbs: 10.5, fat: 0.6 },
                { name: "Olivenöl", amount: "10g", calories: 90, protein: 0, carbs: 0, fat: 10 },
              ],
            },
            {
              mealType: "Abendessen",
              foods: [
                { name: "Magerquark", amount: "250g", calories: 136, protein: 24.3, carbs: 8.1, fat: 0.6 },
                { name: "Beeren", amount: "60g", calories: 29, protein: 0.6, carbs: 5.7, fat: 0.2 },
              ],
            },
          ],
        },
        {
          dayNumber: 3,
          totalCalories: 1918,
          totalProtein: 155.2,
          totalCarbs: 188.6,
          totalFat: 60.4,
          meals: [
            {
              mealType: "Mittagessen",
              foods: [
                { name: "Süßkartoffel (roh)", amount: "400g", calories: 336, protein: 6.2, carbs: 78.1, fat: 0.4 },
                { name: "Lachs", amount: "200g", calories: 387, protein: 37.2, carbs: 0, fat: 24.2 },
                { name: "Spinat", amount: "200g", calories: 51, protein: 5.2, carbs: 14, fat: 0.8 },
                { name: "Olivenöl", amount: "10g", calories: 90, protein: 0, carbs: 0, fat: 10 },
              ],
            },
            {
              mealType: "Abendessen",
              foods: [
                { name: "Skyr", amount: "250g", calories: 139, protein: 24.2, carbs: 8.8, fat: 0.4 },
                { name: "Beerenmix", amount: "60g", calories: 32, protein: 0.6, carbs: 6.4, fat: 0.2 },
              ],
            },
          ],
        },
      ];

      // Create days 4-7 similar to days 1-3
      for (let d = 4; d <= 7; d++) {
        const template = sampleDays[(d - 1) % 3];
        sampleDays.push({
          ...template,
          dayNumber: d,
        });
      }

      // Insert all days and meals
      for (const dayData of sampleDays) {
        const day = await storage.createMealPlanDay({
          mealPlanId: mealPlan.id,
          dayNumber: dayData.dayNumber,
          totalCalories: dayData.totalCalories,
          totalProtein: dayData.totalProtein,
          totalCarbs: dayData.totalCarbs,
          totalFat: dayData.totalFat,
        });

        for (const mealData of dayData.meals) {
          const meal = await storage.createMeal({
            mealPlanDayId: day.id,
            mealType: mealData.mealType,
            name: mealData.mealType,
          });

          for (const food of mealData.foods) {
            await storage.createMealFood({
              mealId: meal.id,
              name: food.name,
              amount: food.amount,
              calories: food.calories,
              protein: food.protein,
              carbs: food.carbs,
              fat: food.fat,
              completed: false,
            });
          }
        }
      }

      res.json({ success: true, mealPlan });
    } catch (error) {
      console.error("Upload meal plan error:", error);
      res.status(500).json({ message: "Ernährungsplan konnte nicht erstellt werden" });
    }
  });

  // ===== Training Plans API =====

  // Get all training plans for a trainer
  app.get("/api/trainers/:trainerId/training-plans", async (req, res) => {
    try {
      const { trainerId } = req.params;
      const plans = await storage.getTrainingPlansByTrainerId(trainerId);
      res.json(plans);
    } catch (error) {
      console.error("Get training plans error:", error);
      res.status(500).json({ message: "Trainingspläne konnten nicht geladen werden" });
    }
  });

  // Create a new training plan
  app.post("/api/trainers/:trainerId/training-plans", async (req, res) => {
    try {
      const { trainerId } = req.params;
      const { name, description, totalSessions, price } = req.body;

      if (!name || !totalSessions) {
        return res.status(400).json({ message: "Name und Anzahl der Einheiten sind erforderlich" });
      }

      const plan = await storage.createTrainingPlan({
        trainerId,
        name,
        description: description || null,
        totalSessions: parseInt(totalSessions),
        price: price ? parseFloat(price) : null,
      });

      res.json(plan);
    } catch (error) {
      console.error("Create training plan error:", error);
      res.status(500).json({ message: "Trainingsplan konnte nicht erstellt werden" });
    }
  });

  // Update a training plan
  app.put("/api/training-plans/:planId", async (req, res) => {
    try {
      const { planId } = req.params;
      const { name, description, totalSessions, price, isActive } = req.body;

      const updateData: Record<string, any> = {};
      if (name !== undefined) updateData.name = name;
      if (description !== undefined) updateData.description = description;
      if (totalSessions !== undefined) updateData.totalSessions = parseInt(totalSessions);
      if (price !== undefined) updateData.price = price ? parseFloat(price) : null;
      if (isActive !== undefined) updateData.isActive = isActive;

      const plan = await storage.updateTrainingPlan(planId, updateData);
      if (!plan) {
        return res.status(404).json({ message: "Trainingsplan nicht gefunden" });
      }

      res.json(plan);
    } catch (error) {
      console.error("Update training plan error:", error);
      res.status(500).json({ message: "Trainingsplan konnte nicht aktualisiert werden" });
    }
  });

  // Delete a training plan
  app.delete("/api/training-plans/:planId", async (req, res) => {
    try {
      const { planId } = req.params;
      await storage.deleteTrainingPlan(planId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete training plan error:", error);
      res.status(500).json({ message: "Trainingsplan konnte nicht gelöscht werden" });
    }
  });

  // Get clients assigned to a training plan
  app.get("/api/training-plans/:planId/clients", async (req, res) => {
    try {
      const { planId } = req.params;
      const clients = await storage.getClientsWithTrainingPlan(planId);
      res.json(clients);
    } catch (error) {
      console.error("Get plan clients error:", error);
      res.status(500).json({ message: "Kunden konnten nicht geladen werden" });
    }
  });

  // Assign a training plan to a client
  app.post("/api/clients/:clientId/training-plan", async (req, res) => {
    try {
      const { clientId } = req.params;
      const { trainingPlanId } = req.body;

      if (!trainingPlanId) {
        return res.status(400).json({ message: "Trainingsplan-ID erforderlich" });
      }

      const clientPlan = await storage.assignTrainingPlanToClient(clientId, trainingPlanId);
      res.json(clientPlan);
    } catch (error) {
      console.error("Assign training plan error:", error);
      res.status(500).json({ message: "Trainingsplan konnte nicht zugewiesen werden" });
    }
  });

  // Get active training plan for a client
  app.get("/api/clients/:clientId/training-plan", async (req, res) => {
    try {
      const { clientId } = req.params;
      const plan = await storage.getActiveClientTrainingPlan(clientId);
      res.json(plan || null);
    } catch (error) {
      console.error("Get client training plan error:", error);
      res.status(500).json({ message: "Trainingsplan konnte nicht geladen werden" });
    }
  });

  // Get all training plans for a client (including history)
  app.get("/api/clients/:clientId/training-plans", async (req, res) => {
    try {
      const { clientId } = req.params;
      const plans = await storage.getClientTrainingPlansByClientId(clientId);
      res.json(plans);
    } catch (error) {
      console.error("Get client training plans error:", error);
      res.status(500).json({ message: "Trainingspläne konnten nicht geladen werden" });
    }
  });

  // Mark a session as complete
  app.post("/api/client-training-plans/:clientPlanId/sessions", async (req, res) => {
    try {
      const { clientPlanId } = req.params;
      const { completedBy, appointmentId, notes } = req.body;

      const session = await storage.markSessionComplete(
        clientPlanId,
        completedBy || "manual",
        appointmentId,
        notes
      );

      res.json(session);
    } catch (error: any) {
      console.error("Mark session complete error:", error);
      if (error.message === "No sessions remaining") {
        return res.status(400).json({ message: "Keine Einheiten mehr übrig" });
      }
      res.status(500).json({ message: "Einheit konnte nicht abgeschlossen werden" });
    }
  });

  // Get sessions for a client training plan
  app.get("/api/client-training-plans/:clientPlanId/sessions", async (req, res) => {
    try {
      const { clientPlanId } = req.params;
      const sessions = await storage.getSessionsByClientTrainingPlanId(clientPlanId);
      res.json(sessions);
    } catch (error) {
      console.error("Get sessions error:", error);
      res.status(500).json({ message: "Einheiten konnten nicht geladen werden" });
    }
  });

  // Deactivate a client training plan
  app.post("/api/client-training-plans/:clientPlanId/deactivate", async (req, res) => {
    try {
      const { clientPlanId } = req.params;
      const plan = await storage.updateClientTrainingPlan(clientPlanId, {
        status: "deactivated",
        deactivatedAt: new Date(),
      });
      
      if (!plan) {
        return res.status(404).json({ message: "Trainingsplan nicht gefunden" });
      }

      res.json(plan);
    } catch (error) {
      console.error("Deactivate plan error:", error);
      res.status(500).json({ message: "Trainingsplan konnte nicht deaktiviert werden" });
    }
  });

  // Assign a training plan to a client
  app.post("/api/training-plans/:planId/assign", async (req, res) => {
    try {
      const { planId } = req.params;
      const { clientId, startDate, endDate } = req.body;
      
      if (!clientId) {
        return res.status(400).json({ message: "Kunde muss ausgewählt werden" });
      }

      const assignment = await storage.assignTrainingPlanToClient(clientId, planId);
      res.json(assignment);
    } catch (error: any) {
      console.error("Assign plan error:", error);
      res.status(500).json({ message: "Plan konnte nicht zugewiesen werden" });
    }
  });

  // Get assignments for a training plan
  app.get("/api/training-plans/:planId/assignments", async (req, res) => {
    try {
      const { planId } = req.params;
      
      // Get all client training plans for this plan
      const assignments = await db
        .select({
          id: clientTrainingPlans.id,
          clientId: clientTrainingPlans.clientId,
          trainingPlanId: clientTrainingPlans.trainingPlanId,
          totalSessions: clientTrainingPlans.totalSessions,
          remainingSessions: clientTrainingPlans.remainingSessions,
          status: clientTrainingPlans.status,
          assignedAt: clientTrainingPlans.assignedAt,
          deactivatedAt: clientTrainingPlans.deactivatedAt,
          client: {
            id: clients.id,
            name: clients.name,
          },
        })
        .from(clientTrainingPlans)
        .innerJoin(clients, eq(clientTrainingPlans.clientId, clients.id))
        .where(eq(clientTrainingPlans.trainingPlanId, planId));
      
      res.json(assignments);
    } catch (error) {
      console.error("Get assignments error:", error);
      res.status(500).json({ message: "Zuweisungen konnten nicht geladen werden" });
    }
  });

  // Deduct a session from a client training plan
  app.post("/api/client-training-plans/:clientPlanId/deduct-session", async (req, res) => {
    try {
      const { clientPlanId } = req.params;
      const session = await storage.markSessionComplete(clientPlanId, "trainer");
      res.json(session);
    } catch (error: any) {
      console.error("Deduct session error:", error);
      if (error.message === "No sessions remaining") {
        return res.status(400).json({ message: "Keine Einheiten mehr übrig" });
      }
      res.status(500).json({ message: "Einheit konnte nicht abgezogen werden" });
    }
  });

  // Delete a client training plan assignment
  app.delete("/api/client-training-plans/:clientPlanId", async (req, res) => {
    try {
      const { clientPlanId } = req.params;
      await db.delete(clientTrainingPlans).where(eq(clientTrainingPlans.id, clientPlanId));
      res.json({ success: true });
    } catch (error) {
      console.error("Delete assignment error:", error);
      res.status(500).json({ message: "Zuweisung konnte nicht gelöscht werden" });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
