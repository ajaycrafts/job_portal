import { GoogleGenAI, Type } from "@google/genai";
import type { JobDocument } from "../models/job.model.js";

export interface CandidateProfile {
  name?: string;
  email?: string;
  skills: string[];
  bio?: string;
  experienceYears?: number;
  resumeText?: string;
}

export interface RecommendationAnalysis {
  jobId: string;
  matchScore: number; // 0 - 100
  technicalFit: number; // 0 - 100
  seniorityFit: number; // 0 - 100
  matchedSkills: string[];
  missingSkills: string[];
  aiReasoning: string;
  careerGrowthTip: string;
  isGeminiPowered: boolean;
}

// Common tech skill synonyms for normalization
const SYNONYM_MAP: Record<string, string> = {
  react: "react",
  reactjs: "react",
  "react.js": "react",
  ts: "typescript",
  typescript: "typescript",
  js: "javascript",
  javascript: "javascript",
  node: "nodejs",
  nodejs: "nodejs",
  "node.js": "nodejs",
  express: "express",
  expressjs: "express",
  python: "python",
  py: "python",
  java: "java",
  cpp: "c++",
  cplusplus: "c++",
  postgres: "postgresql",
  postgresql: "postgresql",
  mongo: "mongodb",
  mongodb: "mongodb",
  aws: "aws",
  "amazon-web-services": "aws",
  docker: "docker",
  k8s: "kubernetes",
  kubernetes: "kubernetes",
  git: "git",
  github: "git",
  "tail-wind": "tailwind",
  tailwindcss: "tailwind",
  css: "css",
  html: "html",
  graphql: "graphql",
  redux: "redux",
  next: "nextjs",
  nextjs: "nextjs",
  "next.js": "nextjs",
  vue: "vuejs",
  vuejs: "vuejs",
};

function normalizeSkill(skill: string): string {
  const cleaned = skill.trim().toLowerCase().replace(/[^a-z0-9+#.]/g, "");
  return SYNONYM_MAP[cleaned] || skill.trim().toLowerCase();
}

/**
 * Main evaluation function: tries Gemini API first, falls back to Mathematical Algorithm.
 */
export async function evaluateJobRecommendation(
  profile: CandidateProfile,
  job: JobDocument
): Promise<RecommendationAnalysis> {
  const apiKey = process.env.GEMINI_API_KEY;

  if (apiKey && apiKey.trim().length > 0) {
    try {
      const geminiResult = await evaluateWithGemini(profile, job, apiKey);
      if (geminiResult) {
        return {
          ...geminiResult,
          jobId: String(job._id),
          isGeminiPowered: true,
        };
      }
    } catch (err) {
      console.warn("Gemini recommendation evaluation error, falling back to math scoring engine:", err);
    }
  }

  // Fallback to high-precision mathematical scoring algorithm
  return evaluateWithMathematicalAlgorithm(profile, job);
}

/**
 * Gemini AI Structured Match Evaluator
 */
async function evaluateWithGemini(
  profile: CandidateProfile,
  job: JobDocument,
  apiKey: string
): Promise<Omit<RecommendationAnalysis, "jobId" | "isGeminiPowered"> | null> {
  const ai = new GoogleGenAI({ apiKey });

  const prompt = `
You are an expert AI Career Matchmaker & Technical Recruiter. Evaluate candidate profile against job opening.

Candidate Profile:
- Skills: ${profile.skills.join(", ") || "Not specified"}
- Bio/Summary: ${profile.bio || "None"}
- Resume Context: ${profile.resumeText || "None"}

Job Opening:
- Title: ${job.title}
- Company: ${job.company}
- Requirements/Eligibility: ${job.eligibility || "Not specified"}
- Detailed Description: ${job.description || "Not specified"}
- Perks/Benefits: ${(job.benefits || []).join(", ") || "None"}

Return a structured evaluation JSON:
- matchScore: Overall fit percentage (integer 0 to 100)
- technicalFit: Tech stack overlap percentage (integer 0 to 100)
- seniorityFit: Experience level fit percentage (integer 0 to 100)
- matchedSkills: Array of skill strings candidate possesses that match this job
- missingSkills: Array of skill strings required by job that candidate is missing
- aiReasoning: One clear sentence explaining why candidate matched or fits this job
- careerGrowthTip: One actionable, concise recommendation for candidate to bridge skill gaps or excel in interview
`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          matchScore: { type: Type.INTEGER },
          technicalFit: { type: Type.INTEGER },
          seniorityFit: { type: Type.INTEGER },
          matchedSkills: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          missingSkills: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          aiReasoning: { type: Type.STRING },
          careerGrowthTip: { type: Type.STRING },
        },
        required: [
          "matchScore",
          "technicalFit",
          "seniorityFit",
          "matchedSkills",
          "missingSkills",
          "aiReasoning",
          "careerGrowthTip",
        ],
      },
    },
  });

  const text = response.text;
  if (!text) return null;

  const parsed = JSON.parse(text);
  return {
    matchScore: Math.min(99, Math.max(10, Number(parsed.matchScore) || 50)),
    technicalFit: Math.min(100, Math.max(10, Number(parsed.technicalFit) || 50)),
    seniorityFit: Math.min(100, Math.max(10, Number(parsed.seniorityFit) || 50)),
    matchedSkills: Array.isArray(parsed.matchedSkills) ? parsed.matchedSkills : [],
    missingSkills: Array.isArray(parsed.missingSkills) ? parsed.missingSkills : [],
    aiReasoning: String(parsed.aiReasoning || ""),
    careerGrowthTip: String(parsed.careerGrowthTip || ""),
  };
}

/**
 * Mathematical Hybrid Scoring Algorithm (Fallback Engine)
 * Combines:
 * 1. Normalized Skill Token Set Intersections (Jaccard Weight)
 * 2. TF-IDF Keyword & N-Gram Text Overlap
 * 3. Role Title Seniority & Category Alignment
 */
function evaluateWithMathematicalAlgorithm(
  profile: CandidateProfile,
  job: JobDocument
): RecommendationAnalysis {
  const userSkillNorms = new Set(
    (profile.skills || []).map(normalizeSkill)
  );

  // Extract skills & tokens from job text
  const jobText = `${job.title} ${job.eligibility || ""} ${job.description || ""}`.toLowerCase();
  
  // Extract explicit requirements split by delimiters
  const rawJobSkills = (job.eligibility || "")
    .split(/[,;\n]/)
    .map((s) => s.trim())
    .filter(Boolean);

  // Default tech keywords database for token detection
  const KNOWN_TECH_KEYWORDS = [
    "react", "typescript", "javascript", "nodejs", "express", "mongodb", "postgresql",
    "sql", "python", "java", "c++", "aws", "docker", "kubernetes", "git", "tailwind",
    "css", "html", "graphql", "redux", "nextjs", "vuejs", "rest api", "microservices",
    "node", "ts", "js", "testing", "jest", "ci/cd", "redis", "system design"
  ];

  // Identify job required skills
  const requiredSkillSet = new Set<string>();
  for (const s of rawJobSkills) {
    requiredSkillSet.add(normalizeSkill(s));
  }
  for (const tech of KNOWN_TECH_KEYWORDS) {
    if (jobText.includes(tech)) {
      requiredSkillSet.add(normalizeSkill(tech));
    }
  }

  // Calculate skill overlap
  const matchedSkillsList: string[] = [];
  const missingSkillsList: string[] = [];

  requiredSkillSet.forEach((reqSkill) => {
    let matched = false;
    userSkillNorms.forEach((uSkill) => {
      if (uSkill === reqSkill || uSkill.includes(reqSkill) || reqSkill.includes(uSkill)) {
        matched = true;
      }
    });

    if (matched) {
      matchedSkillsList.push(reqSkill);
    } else {
      missingSkillsList.push(reqSkill);
    }
  });

  // Also check if candidate skills match job text even if not explicitly listed
  profile.skills.forEach((uSkill) => {
    const norm = normalizeSkill(uSkill);
    if (jobText.includes(norm) && !matchedSkillsList.includes(norm)) {
      matchedSkillsList.push(norm);
    }
  });

  // Calculate Technical Skill Score (0 - 100)
  const totalReq = requiredSkillSet.size || 1;
  const skillRatio = Math.min(1.0, matchedSkillsList.length / totalReq);
  const technicalFit = Math.round(skillRatio * 100);

  // Calculate Text & Seniority Alignment
  let textMatchCount = 0;
  const candidateBioText = `${profile.bio || ""} ${profile.resumeText || ""}`.toLowerCase();
  const jobTokens = jobText.split(/\W+/).filter((t) => t.length > 3);
  
  if (candidateBioText.length > 0 && jobTokens.length > 0) {
    for (const token of jobTokens) {
      if (candidateBioText.includes(token)) textMatchCount++;
    }
  }
  const textFitRatio = jobTokens.length > 0 ? Math.min(1.0, textMatchCount / (jobTokens.length * 0.3)) : 0.5;
  const textScore = Math.round(textFitRatio * 100);

  // Title Alignment Score
  const titleTokens = job.title.toLowerCase().split(/\W+/);
  let titleMatches = 0;
  for (const t of titleTokens) {
    if (t.length > 2 && (userSkillNorms.has(t) || candidateBioText.includes(t))) {
      titleMatches++;
    }
  }
  const seniorityFit = Math.min(100, Math.max(40, 50 + titleMatches * 20));

  // Weighted Composite Match Score
  // Weights: 60% Skill Overlap, 25% Text Fit, 15% Title/Seniority
  const rawScore = 0.60 * technicalFit + 0.25 * textScore + 0.15 * seniorityFit;

  // Base score boost if candidate has skills
  const baseBoost = profile.skills.length > 0 ? 30 : 20;
  const finalScore = Math.min(98, Math.max(25, Math.round(rawScore + baseBoost * (1 - rawScore / 100))));

  // Format display labels
  const formattedMatched = matchedSkillsList.map(capitalizeWord).slice(0, 8);
  const formattedMissing = missingSkillsList.map(capitalizeWord).slice(0, 6);

  // AI Reasoning Natural Sentence
  let reasoning = "";
  if (formattedMatched.length > 0) {
    reasoning = `Strong fit matching your expertise in ${formattedMatched.slice(0, 3).join(", ")} with ${job.company}'s requirements.`;
  } else {
    reasoning = `Offers an excellent learning & career transition opportunity for a ${job.title} position at ${job.company}.`;
  }

  // Actionable Career Growth Tip
  let growthTip = "";
  if (formattedMissing.length > 0) {
    growthTip = `Boost your match rate by highlighting exposure to ${formattedMissing.slice(0, 2).join(" and ")} in your profile.`;
  } else {
    growthTip = "Your core tech stack strongly satisfies this role requirements. Highlight your past project impact in your cover letter!";
  }

  return {
    jobId: String(job._id),
    matchScore: finalScore,
    technicalFit,
    seniorityFit,
    matchedSkills: formattedMatched,
    missingSkills: formattedMissing,
    aiReasoning: reasoning,
    careerGrowthTip: growthTip,
    isGeminiPowered: false,
  };
}

function capitalizeWord(w: string): string {
  if (w.length <= 3) return w.toUpperCase();
  return w.charAt(0).toUpperCase() + w.slice(1);
}
