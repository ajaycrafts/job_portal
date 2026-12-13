import { http } from "./http";
import type {
  ApiSuccess,
  JobRecommendation,
  RecommendationsResponse,
  RecruiterRankingsResponse,
} from "@/types";

export interface QueryProfilePayload {
  skills?: string[];
  bio?: string;
  resumeText?: string;
  experienceYears?: number;
}

export const recommendationsService = {
  async getRecommendations(
    profile?: QueryProfilePayload
  ): Promise<RecommendationsResponse> {
    const params: Record<string, string> = {};
    if (profile?.skills && profile.skills.length > 0) {
      params.skills = profile.skills.join(",");
    }
    if (profile?.bio) {
      params.bio = profile.bio;
    }
    if (profile?.resumeText) {
      params.resumeText = profile.resumeText;
    }
    if (profile?.experienceYears) {
      params.experienceYears = String(profile.experienceYears);
    }

    const res = await http.get<ApiSuccess<RecommendationsResponse>>(
      "/recommendations",
      { params }
    );
    return res.data.data;
  },

  async checkJobMatch(
    jobId: string,
    profile?: QueryProfilePayload
  ): Promise<JobRecommendation> {
    const params: Record<string, string> = {};
    if (profile?.skills && profile.skills.length > 0) {
      params.skills = profile.skills.join(",");
    }
    if (profile?.bio) {
      params.bio = profile.bio;
    }

    const res = await http.get<ApiSuccess<JobRecommendation>>(
      `/recommendations/check/${jobId}`,
      { params }
    );
    return res.data.data;
  },

  async getRecruiterRankings(jobId: string): Promise<RecruiterRankingsResponse> {
    const res = await http.get<ApiSuccess<RecruiterRankingsResponse>>(
      `/recommendations/recruiter/job/${jobId}`
    );
    return res.data.data;
  },
};
