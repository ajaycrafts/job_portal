import type { Request, Response } from "express";
import { Job } from "../models/job.model.js";
import { Application } from "../models/application.model.js";
import { errorResponse, successResponse } from "../utils/apiResponse.js";
import {
  evaluateJobRecommendation,
  type CandidateProfile,
  type RecommendationAnalysis,
} from "../services/aiRecommendation.service.js";

/**
 * GET /api/recommendations
 * Student gets AI-based job recommendations ranked by match score.
 */
export const getRecommendations = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json(errorResponse("Unauthenticated"));
      return;
    }

    const { skills, bio, resumeText, experienceYears } = req.query as {
      skills?: string;
      bio?: string;
      resumeText?: string;
      experienceYears?: string;
    };

    // Build candidate profile from request parameters or defaults
    const candidateSkills = skills
      ? skills.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    const profile: CandidateProfile = {
      skills: candidateSkills,
      bio: bio || "",
      resumeText: resumeText || "",
      experienceYears: Number(experienceYears) || 1,
    };

    // Fetch all active jobs
    const jobs = await Job.find({}).sort({ createdAt: -1 }).limit(50);

    if (jobs.length === 0) {
      res.status(200).json(
        successResponse("Recommendations fetched", {
          bestFits: [],
          growthRoles: [],
          all: [],
          total: 0,
        })
      );
      return;
    }

    // Evaluate each job concurrently or in parallel batch
    const evaluatedPromises = jobs.map(async (job) => {
      const analysis = await evaluateJobRecommendation(profile, job);
      return {
        job,
        analysis,
      };
    });

    const results = await Promise.all(evaluatedPromises);

    // Sort by match score descending
    results.sort((a, b) => b.analysis.matchScore - a.analysis.matchScore);

    const bestFits = results.filter((r) => r.analysis.matchScore >= 85);
    const growthRoles = results.filter(
      (r) => r.analysis.matchScore >= 60 && r.analysis.matchScore < 85
    );

    res.status(200).json(
      successResponse("AI recommendations computed successfully", {
        bestFits,
        growthRoles,
        all: results,
        total: results.length,
      })
    );
  } catch (error) {
    console.error("Error computing recommendations:", error);
    res.status(500).json(errorResponse("Failed to compute recommendations"));
  }
};

/**
 * GET /api/recommendations/check/:jobId
 * Get AI match score analysis for a specific job.
 */
export const checkJobMatch = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json(errorResponse("Unauthenticated"));
      return;
    }

    const { jobId } = req.params;
    const { skills, bio, resumeText } = req.query as {
      skills?: string;
      bio?: string;
      resumeText?: string;
    };

    const job = await Job.findById(jobId);
    if (!job) {
      res.status(404).json(errorResponse("Job not found"));
      return;
    }

    const candidateSkills = skills
      ? skills.split(",").map((s) => s.trim()).filter(Boolean)
      : [];

    const profile: CandidateProfile = {
      skills: candidateSkills,
      bio: bio || "",
      resumeText: resumeText || "",
    };

    const analysis = await evaluateJobRecommendation(profile, job);

    res.status(200).json(
      successResponse("Job match computed successfully", {
        job,
        analysis,
      })
    );
  } catch (error) {
    console.error("Error evaluating job match:", error);
    res.status(500).json(errorResponse("Failed to evaluate job match"));
  }
};

/**
 * GET /api/recommendations/recruiter/job/:jobId
 * Recruiter views candidate applicants ranked by AI Match Fit.
 */
export const getRecruiterCandidateRankings = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user) {
      res.status(401).json(errorResponse("Unauthenticated"));
      return;
    }

    const { jobId } = req.params;
    const job = await Job.findById(jobId);

    if (!job) {
      res.status(404).json(errorResponse("Job not found"));
      return;
    }

    if (job.createdBy !== req.user.userId) {
      res
        .status(403)
        .json(errorResponse("You can only view applicant rankings for your own jobs"));
      return;
    }

    const applicants = await Application.find({ jobId }).sort({ appliedAt: -1 });

    if (applicants.length === 0) {
      res.status(200).json(
        successResponse("Candidate rankings computed", {
          job: {
            _id: job._id,
            title: job.title,
            company: job.company,
          },
          rankedApplicants: [],
        })
      );
      return;
    }

    // Compute AI match analysis for each applicant against the job requirements
    const rankedPromises = applicants.map(async (app) => {
      const candidateProfile: CandidateProfile = {
        name: app.applicantName,
        email: app.applicantEmail,
        skills: app.skills || [],
        bio: app.coverLetter || "",
        resumeText: `${app.applicantName} ${app.coverLetter || ""}`,
      };

      const analysis = await evaluateJobRecommendation(candidateProfile, job);

      return {
        application: app,
        analysis,
      };
    });

    const rankedResults = await Promise.all(rankedPromises);

    // Sort applicants by AI matchScore descending
    rankedResults.sort((a, b) => b.analysis.matchScore - a.analysis.matchScore);

    res.status(200).json(
      successResponse("Candidate rankings computed", {
        job: {
          _id: job._id,
          title: job.title,
          company: job.company,
        },
        rankedApplicants: rankedResults,
        total: rankedResults.length,
      })
    );
  } catch (error) {
    console.error("Error fetching recruiter candidate rankings:", error);
    res.status(500).json(errorResponse("Failed to fetch candidate rankings"));
  }
};
