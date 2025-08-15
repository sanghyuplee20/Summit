"use client";

import * as React from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import supabase from "../../lib/supabaseClient";
import { JobApplication } from "../../types/jobs";

interface CompanySuccess {
  company: string;
  total: number;
  success: number;
  successRate: number;
}

interface CompanySuccessListProps {
  userId: string;
  title?: string;
  description?: string;
}

export const TopSuccessRatesList: React.FC<CompanySuccessListProps> = ({
  userId,
  title = "Top Success Rates",
  description = "Companies with the highest success rates",
}) => {
  const [data, setData] = React.useState<CompanySuccess[]>([]);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    async function fetchApplications() {
      const { data: applicationsData, error } = await supabase
        .from("applications")
        .select("company_name, application_status")
        .eq("user_id", userId);
      if (!error && applicationsData) {
        const grouped: { [key: string]: { total: number; success: number } } =
          {};
        (
          applicationsData as Pick<
            JobApplication,
            "company_name" | "application_status"
          >[]
        ).forEach((app) => {
          const company = app.company_name || "Unknown";
          if (!grouped[company]) {
            grouped[company] = { total: 0, success: 0 };
          }
          grouped[company].total += 1;
          if (
            app.application_status === "Interview" ||
            app.application_status === "Offer"
          ) {
            grouped[company].success += 1;
          }
        });
        const companies = Object.entries(grouped).map(([company, stats]) => ({
          company,
          total: stats.total,
          success: stats.success,
          successRate:
            stats.total > 0 ? (stats.success / stats.total) * 100 : 0,
        }));
        companies.sort((a, b) => b.successRate - a.successRate);
        setData(companies.slice(0, 5));
      }
      setLoading(false);
    }
    fetchApplications();
  }, [userId]);

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        {loading ? (
          <p className="text-center text-sm">Loading...</p>
        ) : data.length === 0 ? (
          <p className="text-center text-sm text-muted-foreground">
            No company data available.
          </p>
        ) : (
          <div className="divide-y divide-gray-200">
            {data.map((item) => (
              <div
                key={item.company}
                className="flex items-center justify-between py-3"
              >
                <div className="flex items-center space-x-3">
                  <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center font-bold">
                    {item.company.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-medium">
                      {item.company.length > 15
                        ? `${item.company.substring(0, 12)}...`
                        : item.company}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {item.success} of {item.total} applications
                    </p>
                  </div>
                </div>
                <div className="text-sm font-semibold">
                  {item.successRate.toFixed(1)}%
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
};
