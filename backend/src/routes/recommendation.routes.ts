import { Router } from "express";
import { requireAuth } from "../middlewares/auth.middleware.js";
import { requireRecruiter } from "../middlewares/role.middleware.js";
import {
  checkJobMatch,
  getRecommendations,
  getRecruiterCandidateRankings,
} from "../controllers/recommendation.controllers.js";

const router = Router();

// Student AI recommendation routes
router.get("/", requireAuth, getRecommendations);
router.get("/check/:jobId", requireAuth, checkJobMatch);

// Recruiter AI candidate ranking route
router.get(
  "/recruiter/job/:jobId",
  requireAuth,
  requireRecruiter,
  getRecruiterCandidateRankings
);

export default router;
