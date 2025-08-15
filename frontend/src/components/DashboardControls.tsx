import React from "react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import StatsModal from "./StatsModal";
import { Cycle, ApplicationStats } from "../types/jobs";
import { Plus, Search } from "lucide-react";

interface AreaChartDataItem {
  date: string;
  applications: number;
}

interface DashboardControlsProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  searchCategory: string;
  setSearchCategory: (category: string) => void;
  searchCategories: string[];
  currentCycle: Cycle | null;
  cycles: Cycle[];
  userId: string;
  areaChartData: AreaChartDataItem[];
  stats: ApplicationStats;
  sankeyInputText: string;
  onAddNewClick: () => void;
}

const DashboardControls: React.FC<DashboardControlsProps> = ({
  searchQuery,
  setSearchQuery,
  searchCategory,
  setSearchCategory,
  searchCategories,
  currentCycle,
  cycles,
  userId,
  areaChartData,
  stats,
  sankeyInputText,
  onAddNewClick,
}) => {
  return (
    <div
      className="flex justify-between items-center mt-4 mb-4"
      data-testid="dashboard-controls"
    >
      <div className="relative flex items-center w-80 mr-2">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <Search className="h-5 w-5 text-gray-400" />
        </div>
        <Input
          type="text"
          placeholder="Search..."
          aria-label="Search applications"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-10 pr-28 bg-white "
        />
        {/* Dropdown Trigger */}
        <div className="absolute inset-y-0 right-0 flex items-center">
          <Select value={searchCategory} onValueChange={setSearchCategory}>
            <SelectTrigger className="w-auto h-full px-3 border-l border-gray-300 rounded-l-none rounded-r-md bg-white hover:bg-gray-100 focus:ring-0 focus:outline-none">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent className="bg-white">
              {searchCategories.map((category) => (
                <SelectItem
                  key={category}
                  value={category}
                  className="hover:bg-gray-100"
                >
                  {category}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Buttons on the right */}
      <div className="flex items-center gap-2">
        <StatsModal
          currentCycle={currentCycle}
          cycles={cycles}
          userId={userId}
          areaChartData={areaChartData}
          stats={stats}
          sankeyInputText={sankeyInputText}
        />
        <button
          onClick={onAddNewClick}
          className="flex items-center gap-1 px-4 py-2 bg-gray-800 text-gray-200 rounded shadow-sm hover:bg-gray-700 transition-colors duration-300 ease-in-out"
        >
          <Plus className="w-4 h-4" />
          <span className="hidden md:inline-block">Add New</span>
        </button>
      </div>
    </div>
  );
};

export default DashboardControls;
