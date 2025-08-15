import React, { useState } from "react";
import { BarChart, Copy, Check } from "lucide-react";
import { Cycle, ApplicationStats } from "../types/jobs";
import { GraphDashboard } from "./GraphDashboard";
import SankeyEmbed from "./SankeyEmbed";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

interface AreaChartData {
  date: string;
  applications: number;
}

interface StatsModalProps {
  currentCycle: Cycle | null;
  cycles: Cycle[];
  userId: string;
  areaChartData: AreaChartData[]; // Use the defined interface
  stats: ApplicationStats;
  sankeyInputText: string;
}

const StatsModal: React.FC<StatsModalProps> = ({
  currentCycle,
  cycles,
  userId,
  areaChartData,
  stats,
  sankeyInputText,
}) => {
  const [isHovering, setIsHovering] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(sankeyInputText).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000); // Reset after 2 seconds
      },
      (err) => {
        console.error("Could not copy text: ", err);
        // Optionally show an error message to the user
      },
    );
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          className="p-2 bg-white text-gray-700 rounded-md shadow-sm hover:bg-gray-100 transition-colors duration-300 ease-in-out"
          title="View Statistics & Flow"
          data-cy="stats-graphs-button"
        >
          <BarChart className="w-5 h-5" />
        </button>
      </DialogTrigger>
      <DialogContent
        className="sm:max-w-[90%] h-[80vh] flex flex-col"
        data-cy="stats-modal"
      >
        <DialogHeader>
          <DialogTitle data-cy="stats-modal-title">Statistics</DialogTitle>
          <DialogDescription>
            Cycle: {currentCycle ? ` ${currentCycle.value}` : ""}
          </DialogDescription>
        </DialogHeader>
        <Tabs
          defaultValue="stats"
          className="flex-grow flex flex-col overflow-hidden"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="stats">General Statistics</TabsTrigger>
            <TabsTrigger value="sankey" data-cy="sankey-tab-trigger">
              Sankey Diagram
            </TabsTrigger>
          </TabsList>
          <TabsContent value="stats" className="flex-grow overflow-auto p-4">
            <h2 className="text-xl font-bold leading-7 text-gray-800 sm:text-2xl sm:truncate mb-4">
              General Statistics
            </h2>
            <GraphDashboard
              currentCycle={currentCycle}
              cycles={cycles}
              userId={userId}
              areaChartData={areaChartData}
              stats={stats}
            />
          </TabsContent>
          <TabsContent
            value="sankey"
            className="flex-grow overflow-auto p-4 flex flex-col"
          >
            <h2 className="text-xl font-bold leading-7 text-gray-800 sm:text-2xl sm:truncate mb-4">
              Sankey Diagram
            </h2>
            <div className="w-full flex-grow" data-cy="sankey-container">
              <SankeyEmbed sankeyInputText={sankeyInputText} height="100%" />
            </div>
            <div className="text-center text-xs text-gray-500 mt-2">
              <p>
                If the diagram isn't working as expected, or for more
                customization options, you can copy the raw data below and paste
                it into{" "}
                <a
                  href="https://sankeymatic.com/build/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-blue-600 hover:underline"
                >
                  SankeyMATIC.com
                </a>
                .
              </p>
              <details className="mt-1 cursor-pointer">
                <summary>Show Sankey Raw Data</summary>
                <div
                  className="relative"
                  onMouseEnter={() => setIsHovering(true)}
                  onMouseLeave={() => setIsHovering(false)}
                >
                  <pre className="mt-1 p-2 pr-10 bg-gray-100 rounded text-left text-xs overflow-auto max-h-24">
                    {sankeyInputText}
                  </pre>
                  {isHovering && (
                    <button
                      onClick={handleCopy}
                      className="absolute top-1 right-1 p-1 bg-gray-300 hover:bg-gray-400 rounded text-gray-700 transition-colors"
                      title={copied ? "Copied!" : "Copy to clipboard"}
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  )}
                </div>
              </details>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
};

export default StatsModal;
