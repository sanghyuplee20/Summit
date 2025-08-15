"use client";

import * as React from "react";
import { Label, Pie, PieChart as RechartsPieChart } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { TrendingUp } from "lucide-react";

interface CycleStats {
  applied: number;
  oa: number;
  interview: number;
  offer: number;
  rejection: number;
  other: number;
}

interface CyclePieChartProps {
  stats: CycleStats;
  title?: string;
  description?: string;
  footerText?: string;
}

const statusHexColors: Record<string, string> = {
  applied: "hsl(var(--chart-1))", // --chart-1: 221.2 83.2% 53.3%;
  oa: "hsl(var(--chart-2))", // --chart-2: 212 95% 68%;
  interview: "hsl(var(--chart-3))", // --chart-3: 216 92% 60%;
  rejection: "hsl(var(--chart-4))", // --chart-4: 210 98% 78%;
  offer: "hsl(var(--chart-5))", // --chart-5: 212 97% 87%;
  other: "hsl(var(--chart-6))",
};

const chartConfig: ChartConfig = {
  applied: { label: "Applied", color: statusHexColors.applied },
  oa: { label: "OA", color: statusHexColors.oa },
  interview: { label: "Interview", color: statusHexColors.interview },
  offer: { label: "Offer", color: statusHexColors.offer },
  rejection: { label: "Rejection", color: statusHexColors.rejection },
  other: { label: "Other", color: statusHexColors.other },
};

export const CyclePieChart: React.FC<CyclePieChartProps> = ({
  stats,
  title = "Cycle Statistics",
  description = "Current Cycle Stats",
  footerText = "Updated automatically",
}) => {
  const chartData = React.useMemo(
    () => [
      { name: "Applied", value: stats.applied, fill: statusHexColors.applied },
      { name: "OA", value: stats.oa, fill: statusHexColors.oa },
      {
        name: "Interview",
        value: stats.interview,
        fill: statusHexColors.interview,
      },
      { name: "Offer", value: stats.offer, fill: statusHexColors.offer },
      {
        name: "Rejection",
        value: stats.rejection,
        fill: statusHexColors.rejection,
      },
      { name: "Other", value: stats.other, fill: statusHexColors.other },
    ],
    [stats],
  );

  const total = React.useMemo(
    () => chartData.reduce((acc, curr) => acc + curr.value, 0),
    [chartData],
  );

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        <ChartContainer
          config={chartConfig}
          className="bg-white mx-auto aspect-square max-h-[250px]"
        >
          <RechartsPieChart>
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Pie
              data={chartData}
              dataKey="value"
              nameKey="name"
              innerRadius={60}
              strokeWidth={5}
            >
              <Label
                content={({ viewBox }) => {
                  if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                    return (
                      <text
                        x={viewBox.cx}
                        y={viewBox.cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        <tspan className="fill-foreground text-3xl font-bold">
                          {total.toLocaleString()}
                        </tspan>
                        <tspan className="fill-muted-foreground" dy={24}>
                          Total
                        </tspan>
                      </text>
                    );
                  }
                  return null;
                }}
              />
            </Pie>
          </RechartsPieChart>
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
