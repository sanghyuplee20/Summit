"use client";

import * as React from "react";
import { TrendingUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  LabelList,
} from "recharts";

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
import { Cycle } from "@/types/jobs";

interface ApplicationsLineChartProps {
  cyclesData: Cycle[];
  title?: string;
  description?: string;
  footerText?: string;
  period?: string;
}

export const CycleTotalApplicationsChart: React.FC<
  ApplicationsLineChartProps
> = ({
  cyclesData,
  title = "Total Applications per Cycle",
  description = "Applications count by cycle",
  footerText = "Check progress across cycles",
}) => {
  const chartData = React.useMemo(() => {
    return cyclesData.map((cycle) => ({
      name: cycle.value,
      applications: cycle.total_application_count,
    }));
  }, [cyclesData]);

  const chartConfig: ChartConfig = {
    applications: { label: "Applications", color: "hsl(var(--chart-6))" },
  };

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        <ChartContainer
          config={chartConfig}
          className="bg-white mx-auto h-[220px] w-full"
        >
          <BarChart
            width={873}
            height={250}
            data={chartData}
            layout="vertical"
            margin={{ right: 16 }}
          >
            <CartesianGrid horizontal={false} strokeDasharray="3 3" />
            <YAxis dataKey="name" type="category" hide />
            <XAxis dataKey="applications" type="number" hide />
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent indicator="line" />}
            />
            <Bar
              dataKey="applications"
              layout="vertical"
              fill="hsl(var(--chart-6))"
              radius={4}
            >
              <LabelList
                dataKey="name"
                position="insideLeft"
                offset={8}
                className="fill-gray-900"
                fontSize={12}
              />
            </Bar>
          </BarChart>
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
