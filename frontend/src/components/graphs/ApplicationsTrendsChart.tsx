"use client";

import * as React from "react";
import { AreaChart, Area, CartesianGrid, XAxis, Tooltip } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltipContent,
  ChartConfig,
} from "@/components/ui/chart";

export interface ApplicationsTrendData {
  date: string;
  applications: number;
}

interface ApplicationsAreaChartProps {
  data: ApplicationsTrendData[];
  title?: string;
  description?: string;
}

export const ApplicationstrendsChart: React.FC<ApplicationsAreaChartProps> = ({
  data,
  title = "Your Applications Trend",
  description = "Daily application count over the past month",
}) => {
  const chartConfig: ChartConfig = {
    applications: { label: "Applications", color: "hsl(var(--chart-3))" },
  };

  const todayStr = new Date().toISOString().split("T")[0];

  const todayData = data.find((d) => d.date === todayStr);
  const todayApplications = todayData ? todayData.applications : 0;

  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const monthApplications = data
    .filter((d) => {
      const date = new Date(d.date);
      return (
        date.getMonth() === currentMonth && date.getFullYear() === currentYear
      );
    })
    .reduce((sum, d) => sum + d.applications, 0);

  return (
    <Card className="pt-3">
      <CardHeader className="flex flex-col sm:flex-row sm:justify-between">
        <div className="flex flex-col justify-center gap-1 px-6 py-5 sm:py-6">
          <CardTitle className="text-xl">{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
          <div className="flex flex-col items-end justify-center gap-1 px-4 py-5 sm:py-6">
            <p className="text-xs text-muted-foreground">
              This Month&apos;s Applications
            </p>
            <p className="text-lg font-bold sm:text-3xl">
              {monthApplications.toLocaleString()}
            </p>
          </div>
          <div className="flex flex-col items-end justify-center gap-1 px-4 py-5 sm:py-6">
            <p className="text-xs text-muted-foreground">
              Today&apos;s Applications
            </p>
            <p className="text-lg font-bold sm:text-3xl">
              {todayApplications.toLocaleString()}
            </p>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer
          config={chartConfig}
          className="bg-white h-[230px] w-full"
        >
          <AreaChart
            width={900}
            height={180}
            data={data}
            margin={{ top: 7, left: 12, right: 12 }}
          >
            <CartesianGrid vertical={false} strokeDasharray="3 3" />
            <XAxis
              dataKey="date"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              minTickGap={32}
              tickFormatter={(value) => {
                const date = new Date(value);
                return date.toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                });
              }}
            />
            <Tooltip content={<ChartTooltipContent />} />
            <defs>
              <linearGradient id="fillApplications" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="5%"
                  stopColor="hsl(var(--chart-3))"
                  stopOpacity={0.8}
                />
                <stop
                  offset="95%"
                  stopColor="hsl(var(--chart-1))"
                  stopOpacity={0.1}
                />
              </linearGradient>
            </defs>
            <Area
              dataKey="applications"
              type="monotone"
              fill="url(#fillApplications)"
              stroke="hsl(var(--chart-3))"
              strokeWidth={2}
            />
          </AreaChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
};
