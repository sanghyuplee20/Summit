"use client";

import * as React from "react";
import { TrendingUp } from "lucide-react";
import { Label, PolarRadiusAxis, RadialBar, RadialBarChart } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartConfig,
} from "@/components/ui/chart";

interface InterviewRateGaugeProps {
  total: number;
  success: number; // Interview + Offer
  title?: string;
  description?: string;
  footerText?: string;
}

export const InterviewRateGauge: React.FC<InterviewRateGaugeProps> = ({
  total,
  success,
  title = "Interview Rate",
  description = "Success rate in current cycle",
  footerText = "Based on interviews and offers",
}) => {
  const interviewedPercentage = total > 0 ? (success / total) * 100 : 0;
  const notInterviewedPercentage =
    total > 0 ? ((total - success) / total) * 100 : 0;

  const gaugeData = [
    {
      interviewed: interviewedPercentage,
      notInterviewed: notInterviewedPercentage,
    },
  ];

  const chartConfig: ChartConfig = {
    interviewed: { label: "Interviewed", color: "hsl(var(--chart-3))" },
    notInterviewed: { label: "Not Interviewed", color: "hsl(var(--chart-5))" },
  };

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-1 items-center pb-0">
        <ChartContainer
          config={chartConfig}
          className="bg-white mx-auto aspect-square w-full max-w-[250px] pt-10"
        >
          <RadialBarChart
            data={gaugeData}
            startAngle={180}
            endAngle={0}
            innerRadius={80}
            outerRadius={130}
          >
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
              <Label
                content={({ viewBox }) => {
                  if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                    return (
                      <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle">
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy || 0) - 16}
                          className="fill-foreground text-2xl font-bold"
                        >
                          {interviewedPercentage.toFixed(2)}%
                        </tspan>
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy || 0) + 4}
                          className="fill-muted-foreground"
                        >
                          Interviewed
                        </tspan>
                      </text>
                    );
                  }
                  return null;
                }}
              />
            </PolarRadiusAxis>
            <RadialBar
              dataKey="interviewed"
              stackId="a"
              cornerRadius={5}
              fill={chartConfig.interviewed.color}
              className="stroke-transparent stroke-2"
            />
            <RadialBar
              dataKey="notInterviewed"
              stackId="a"
              cornerRadius={5}
              fill={chartConfig.notInterviewed.color}
              className="stroke-transparent stroke-2"
            />
          </RadialBarChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="flex-col gap-2 text-sm">
        <div className="flex items-center gap-2 font-medium leading-none">
          <TrendingUp className="h-4 w-4" />
          {footerText}
        </div>
      </CardFooter>
    </Card>
  );
};
