import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  Target,
  TrendingUp,
  CheckCircle2,
  AlertTriangle,
  Building2,
  DollarSign,
  EyeOff,
  ArrowRight,
  Brain,
  Zap,
} from "lucide-react";
import { recommendationsService } from "@/services/recommendations.service";
import { profileStore } from "@/lib/storage";
import { getErrorMessage } from "@/services/http";
import type { JobRecommendation } from "@/types";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Modal } from "@/components/ui/Modal";
import { formatSalary, getInitials } from "@/lib/utils";

export function RecommendationsPage() {
  const [userProfile, setUserProfile] = useState(() => profileStore.get());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [bestFits, setBestFits] = useState<JobRecommendation[]>([]);
  const [growthRoles, setGrowthRoles] = useState<JobRecommendation[]>([]);
  const [allRecs, setAllRecs] = useState<JobRecommendation[]>([]);
  const [activeTab, setActiveTab] = useState<"best" | "growth" | "all">("best");

  // Skill Radar Modal
  const [selectedRec, setSelectedRec] = useState<JobRecommendation | null>(null);

  const fetchRecommendations = useCallback(() => {
    setLoading(true);
    setError(null);
    const profile = profileStore.get();
    setUserProfile(profile);

    recommendationsService
      .getRecommendations({
        skills: profile.skills,
        bio: profile.about || profile.headline,
        resumeText: `${profile.name} ${profile.headline} ${profile.about} ${profile.skills.join(" ")}`,
      })
      .then((data) => {
        setBestFits(data.bestFits || []);
        setGrowthRoles(data.growthRoles || []);
        setAllRecs(data.all || []);
      })
      .catch((err) => setError(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    fetchRecommendations();
  }, [fetchRecommendations]);

  const activeList =
    activeTab === "best"
      ? bestFits
      : activeTab === "growth"
      ? growthRoles
      : allRecs;

  return (
    <div className="space-y-8">
      {/* Header section */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-50 px-3 py-1 text-xs font-semibold text-primary-700">
            <Sparkles className="h-3.5 w-3.5" />
            AI Match Engine Active
          </div>
          <h1 className="mt-2 text-2xl font-bold text-slate-900 sm:text-3xl">
            AI Job Recommendations
          </h1>
          <p className="mt-1 text-slate-500">
            Real-time job matching based on your skill profile, experience, and career trajectory.
          </p>
        </div>

        {/* Candidate Profile Skills Summary */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:max-w-xs">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold text-slate-700">Your Target Skills</span>
            <Link
              to="/dashboard/profile"
              className="font-medium text-primary-600 hover:text-primary-700"
            >
              Edit skills
            </Link>
          </div>
          {userProfile.skills.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1">
              {userProfile.skills.slice(0, 5).map((skill) => (
                <span
                  key={skill}
                  className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                >
                  {skill}
                </span>
              ))}
              {userProfile.skills.length > 5 && (
                <span className="text-xs text-slate-400">
                  +{userProfile.skills.length - 5} more
                </span>
              )}
            </div>
          ) : (
            <p className="mt-1 text-xs text-amber-600">
              No skills added yet. Add skills to get high-accuracy matches!
            </p>
          )}
        </div>
      </div>

      {/* Track Category Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("best")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === "best"
                ? "bg-primary-600 text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200"
            }`}
          >
            <Target className="h-4 w-4" />
            Instant Fits ({bestFits.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("growth")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === "growth"
                ? "bg-primary-600 text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200"
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            Growth Opportunities ({growthRoles.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("all")}
            className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === "all"
                ? "bg-primary-600 text-white shadow-sm"
                : "bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 border border-slate-200"
            }`}
          >
            <Zap className="h-4 w-4" />
            All Recommended ({allRecs.length})
          </button>
        </div>
      </div>

      {/* Main recommendation feed */}
      {error ? (
        <ErrorState message={error} onRetry={fetchRecommendations} />
      ) : loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-44 w-full" />
          ))}
        </div>
      ) : activeList.length === 0 ? (
        <EmptyState
          icon={Brain}
          title={
            activeTab === "best"
              ? "No instant fit jobs found"
              : activeTab === "growth"
              ? "No growth roles found"
              : "No recommendations available"
          }
          description="Try adding more skills to your profile or browse all available jobs."
          action={
            <Link to="/jobs">
              <Button>Explore All Job Postings</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {activeList.map(({ job, analysis }) => {
            const isHighFit = analysis.matchScore >= 85;
            const salaryText = formatSalary(
              job.discloseSalary,
              job.salaryMin,
              job.salaryMax,
              job.salaryCurrency,
              job.salaryPeriod
            );

            return (
              <div
                key={job._id}
                className="group relative rounded-xl border border-slate-200 bg-white p-6 shadow-card transition-all hover:border-primary-200 hover:shadow-card-hover"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-4">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-base font-bold text-primary-700">
                      {getInitials(job.company)}
                    </span>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Link
                          to={`/jobs/${job._id}`}
                          className="text-lg font-bold text-slate-900 transition-colors hover:text-primary-600"
                        >
                          {job.title}
                        </Link>
                      </div>

                      <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                        <Building2 className="h-4 w-4 text-slate-400" />
                        {job.company}
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <Badge tone="emerald">
                          {job.openings} opening{job.openings > 1 ? "s" : ""}
                        </Badge>
                        {job.discloseSalary === false ? (
                          <Badge tone="slate">
                            <EyeOff className="mr-1 h-3 w-3" />
                            Salary Undisclosed
                          </Badge>
                        ) : (job.salaryMin || job.salaryMax) ? (
                          <Badge tone="blue">
                            <DollarSign className="mr-1 h-3 w-3" />
                            {salaryText}
                          </Badge>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Match Score Badge */}
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <div
                      className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold ${
                        isHighFit
                          ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                          : "bg-amber-100 text-amber-800 border border-amber-300"
                      }`}
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>{analysis.matchScore}% Match</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedRec({ job, analysis })}
                      className="text-xs font-medium text-primary-600 hover:text-primary-700 hover:underline"
                    >
                      View AI Analysis →
                    </button>
                  </div>
                </div>

                {/* AI Reasoning Note */}
                <div className="mt-4 rounded-lg bg-primary-50/50 p-3 text-xs text-slate-700 border border-primary-100/60">
                  <span className="font-semibold text-primary-900">AI Recommendation Reasoning: </span>
                  {analysis.aiReasoning}
                </div>

                {/* Skill Match pills */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-600">Matched Skills:</span>
                    {analysis.matchedSkills.length > 0 ? (
                      analysis.matchedSkills.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-medium text-emerald-700"
                        >
                          <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                          {skill}
                        </span>
                      ))
                    ) : (
                      <span className="text-slate-400 italic">None matched yet</span>
                    )}
                  </div>

                  <Link to={`/jobs/${job._id}`}>
                    <Button size="sm">
                      Apply Now <ArrowRight className="ml-1 h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* AI Skill Radar & Gap Analysis Modal */}
      {selectedRec && (
        <Modal
          open={!!selectedRec}
          onClose={() => setSelectedRec(null)}
          title="AI Match Analysis & Skill Radar"
        >
          <div className="space-y-6">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedRec.job.title}</h3>
                <p className="text-xs text-slate-500">{selectedRec.job.company}</p>
              </div>
              <div className="rounded-full bg-primary-100 px-3 py-1 text-sm font-bold text-primary-800">
                {selectedRec.analysis.matchScore}% Match
              </div>
            </div>

            {/* Score sub-bars */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <span>Technical Fit</span>
                  <span className="font-bold text-slate-900">{selectedRec.analysis.technicalFit}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{ width: `${selectedRec.analysis.technicalFit}%` }}
                  />
                </div>
              </div>

              <div className="rounded-lg bg-slate-50 p-3">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <span>Seniority Fit</span>
                  <span className="font-bold text-slate-900">{selectedRec.analysis.seniorityFit}%</span>
                </div>
                <div className="mt-1.5 h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-blue-500 rounded-full"
                    style={{ width: `${selectedRec.analysis.seniorityFit}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Matched Skills */}
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Matched Qualifications
              </h4>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {selectedRec.analysis.matchedSkills.length > 0 ? (
                  selectedRec.analysis.matchedSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {skill}
                    </span>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">No direct skill matches found.</p>
                )}
              </div>
            </div>

            {/* Skill Gaps */}
            {selectedRec.analysis.missingSkills.length > 0 && (
              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Skills to Bridge / Missing Requirements
                </h4>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {selectedRec.analysis.missingSkills.map((skill) => (
                    <span
                      key={skill}
                      className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Career Growth Advice */}
            <div className="rounded-xl bg-amber-50/70 border border-amber-200/70 p-4 space-y-1">
              <p className="text-xs font-bold text-amber-900">💡 AI Career Growth Recommendation:</p>
              <p className="text-xs text-amber-800">{selectedRec.analysis.careerGrowthTip}</p>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setSelectedRec(null)}>
                Close
              </Button>
              <Link to={`/jobs/${selectedRec.job._id}`}>
                <Button>Apply for this Job</Button>
              </Link>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
