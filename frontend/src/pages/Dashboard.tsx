import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import supabase from "../lib/supabaseClient";
import { Session } from "@supabase/supabase-js";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Navbar from "../components/Navbar";
import StatusFilter from "../components/StatusFilter";
import ListView from "../components/ListView";
import ColumnView from "../components/ColumnView";
import { JobApplication, Cycle, ApplicationStats } from "../types/jobs";
import CreateCycleModal from "../components/CreateCycleModal";
import Chatbot from "@/components/ChatBot";
import EditApplicationModal from "../components/EditApplicationModal";
import CreateApplicationModal from "../components/CreateApplicationModal";
import { statusColors } from "../lib/constants";
import DashboardControls from "../components/DashboardControls";
import { Pencil, Trash2 } from "lucide-react";
import DeleteCycleModal from "@/components/DeleteCycleModal";
import EditCycleModal from "@/components/EditCycleModal";

interface SortConfig {
  key: keyof JobApplication | null;
  direction: "ascending" | "descending";
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [session, setSession] = useState<Session | null>(null);
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"list" | "column">(() => {
    const savedViewMode = localStorage.getItem("viewMode");
    return savedViewMode === "list" || savedViewMode === "column"
      ? savedViewMode
      : "list";
  });
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [cycles, setCycles] = useState<Cycle[]>([]);
  const [currentCycle, setCurrentCycle] = useState<Cycle | null>(null);
  const [firstLoad, setFirstLoad] = useState(true);
  const [showCreateCycleModal, setShowCreateCycleModal] = useState(false);
  const [showCreateApplicationModal, setShowCreateApplicationModal] =
    useState(false);
  const [refreshCounter, setRefreshCounter] = useState(0);
  const [showDeleteCycleModal, setShowDeleteCycleModal] = useState(false);
  const [showEditCycleModal, setShowEditCycleModal] = useState(false);

  const [stats, setStats] = useState<ApplicationStats>({
    all: 0,
    applied: 0,
    oa: 0,
    interview: 0,
    rejection: 0,
    offer: 0,
    other: 0,
  });

  const [showEditApplicationModal, setShowEditApplicationModal] =
    useState(false);
  const [editingApplication, setEditingApplication] =
    useState<JobApplication | null>(null);

  // default sort by updated at
  const [sortConfig, setSortConfig] = useState<SortConfig>({
    key: "updated_at",
    direction: "descending",
  });

  const [searchQuery, setSearchQuery] = useState<string>("");
  const [searchCategory, setSearchCategory] = useState<string>("All");
  const searchCategories = ["All", "Company", "Position", "Job ID"];

  // Generate Sankey input based on current stats
  const sankeyLines: string[] = [];
  const oaFlow = stats.oa + stats.interview + stats.offer;
  const interviewFlow = stats.interview + stats.offer;

  if (oaFlow > 0) {
    sankeyLines.push(`Applications [${oaFlow}] OA`);
  }
  if (interviewFlow > 0) {
    sankeyLines.push(`OA [${interviewFlow}] Interview`);
  }
  if (stats.offer > 0) {
    sankeyLines.push(`Interview [${stats.offer}] Offer`);
  }
  if (stats.other > 0) {
    sankeyLines.push(`Applications [${stats.other}] Other`);
  }
  if (stats.rejection > 0) {
    sankeyLines.push(`Applications [${stats.rejection}] Rejected`);
  }
  if (stats.applied > 0) {
    sankeyLines.push(`Applications [${stats.applied}] No Answer`);
  }
  const sankeyInputText = sankeyLines.join("\n");

  useEffect(() => {
    localStorage.setItem("viewMode", viewMode);
  }, [viewMode]);

  useEffect(() => {
    const getSession = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setSession(session);
      if (!session) {
        navigate("/");
      }
    };

    getSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (event, session) => {
        setSession(session);
        if (event === "SIGNED_OUT") {
          navigate("/");
        }
      },
    );

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [navigate]);

  useEffect(() => {
    const fetchCycles = async () => {
      if (!session?.user?.id) return;
      const { data, error } = await supabase
        .from("cycles")
        .select("*")
        .eq("user_id", session.user.id)
        .order("start_date", { ascending: true });

      if (error) {
        console.error("Error fetching cycles:", error);
        return;
      }

      if (data) {
        const formattedCycles = data.map((cycle) => ({
          label: cycle.id.toString(),
          value: cycle.name,
          startDate: cycle.start_date,
          endDate: cycle.end_date,
          total_application_count: cycle.total_application_count,
          total_oa_count: cycle.total_oa_count,
          total_interview_count: cycle.total_interview_count,
          total_offer_count: cycle.total_offer_count,
          total_rejection_count: cycle.total_rejection_count,
          total_other_count: cycle.total_other_count,
        }));

        setCycles(formattedCycles);

        const lastSelectedCycleId = localStorage.getItem("lastSelectedCycle");

        if (
          lastSelectedCycleId &&
          formattedCycles.some((cycle) => cycle.label === lastSelectedCycleId)
        ) {
          setCurrentCycle(
            formattedCycles.find(
              (cycle) => cycle.label === lastSelectedCycleId,
            ) || formattedCycles[0],
          );
        } else if (formattedCycles.length > 0) {
          setCurrentCycle(formattedCycles[0]);
        }
      }
    };

    if (session) {
      fetchCycles();
    }
  }, [session]);

  useEffect(() => {
    const fetchApplications = async () => {
      if (!session?.user?.id) return;
      if (firstLoad) setLoading(true);

      try {
        const { data: apps, error: appsError } = await supabase
          .from("applications")
          .select("*")
          .eq("user_id", session.user.id)
          .eq("cycle", currentCycle?.label)
          .order("updated_at", { ascending: false });

        if (appsError) throw appsError;

        const uniqueCompanies = [
          ...new Set((apps || []).map((app) => app.company_name)),
        ];

        const { data: companies, error: companiesError } = await supabase
          .from("companies")
          .select("name, logo_url")
          .in("name", uniqueCompanies);

        if (companiesError) throw companiesError;

        const logoMap = Object.fromEntries(
          (companies || []).map((c) => [c.name, c.logo_url]),
        );

        const grouped: Record<string, JobApplication[]> = {};
        for (const app of apps || []) {
          const status = app.application_status || "Other";
          if (!grouped[status]) grouped[status] = [];
          grouped[status].push(app);
        }

        const appsWithOrderAndLogos = Object.values(grouped).flatMap(
          (statusGroup) =>
            statusGroup.map((app, index) => ({
              ...app,
              logo_url: logoMap[app.company_name] || null,
              order: app.order ?? index,
            })),
        );

        setApplications(appsWithOrderAndLogos);
      } catch (err) {
        console.error("Error fetching applications or companies:", err);
        setError("Failed to load your job applications");
      } finally {
        if (firstLoad) {
          setLoading(false);
          setFirstLoad(false);
        }
      }
    };

    if (session && currentCycle) {
      fetchApplications();
    }
  }, [session, currentCycle, refreshCounter, firstLoad]);

  useEffect(() => {
    const newStats: ApplicationStats = {
      all: 0,
      applied: 0,
      oa: 0,
      interview: 0,
      rejection: 0,
      offer: 0,
      other: 0,
    };

    newStats.all = applications.length;
    applications.forEach((app) => {
      const status = app.application_status.toLocaleLowerCase() || "other";
      if (status in newStats) {
        newStats[status as keyof ApplicationStats] += 1;
      } else {
        newStats.other += 1;
      }
    });

    setStats(newStats);
  }, [applications, currentCycle]);

  // Memo for ListView: Filters by STATUS and SEARCH
  const filteredApplications = useMemo(() => {
    return applications
      .filter(
        (app) =>
          statusFilter === "All" || app.application_status === statusFilter,
      )
      .filter((app) => {
        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        switch (searchCategory) {
          case "Company":
            return app.company_name?.toLowerCase().includes(query);
          case "Position":
            return app.job_name?.toLowerCase().includes(query);
          case "Job ID":
            return app.job_id?.toLowerCase().includes(query);
          case "All":
          default:
            return (
              app.company_name?.toLowerCase().includes(query) ||
              app.job_name?.toLowerCase().includes(query) ||
              app.job_id?.toLowerCase().includes(query)
            );
        }
      });
  }, [applications, statusFilter, searchQuery, searchCategory]);

  // Function to handle sort requests
  const requestSort = (key: keyof JobApplication) => {
    if (sortConfig.key === key) {
      setSortConfig({
        key,
        direction:
          sortConfig.direction === "ascending" ? "descending" : "ascending",
      });
    } else {
      setSortConfig({ key, direction: "ascending" });
    }
  };

  // Memo for ListView: Sorts the filtered list
  const sortedApplications = useMemo(() => {
    // Start with the applications already filtered by status AND search
    const sortableItems = [...filteredApplications];

    if (sortConfig.key !== null) {
      sortableItems.sort((a, b) => {
        // Helper to get value, handling potential undefined keys if needed
        const getSortValue = (
          item: JobApplication,
          key: keyof JobApplication,
        ) => {
          // Handle specific cases like dates or case-insensitive strings if needed
          if (
            key === "deadline" ||
            key === "created_at" ||
            key === "updated_at"
          ) {
            return item[key] ? new Date(item[key]!).getTime() : 0;
          }
          const value = item[key];
          if (typeof value === "string") {
            return value.toLowerCase(); // Case-insensitive string sort
          }
          return value; // Numbers or other types
        };

        const valA = getSortValue(a, sortConfig.key!);
        const valB = getSortValue(b, sortConfig.key!);

        const aIsNull =
          valA === null ||
          valA === undefined ||
          (valA === 0 &&
            (sortConfig.key === "deadline" ||
              sortConfig.key === "created_at" ||
              sortConfig.key === "updated_at"));
        const bIsNull =
          valB === null ||
          valB === undefined ||
          (valB === 0 &&
            (sortConfig.key === "deadline" ||
              sortConfig.key === "created_at" ||
              sortConfig.key === "updated_at"));

        if (aIsNull && bIsNull) return 0;
        if (aIsNull) return 1; // Nulls/empty dates last
        if (bIsNull) return -1; // Nulls/empty dates last

        if (valA < valB) {
          return sortConfig.direction === "ascending" ? -1 : 1;
        }
        if (valA > valB) {
          return sortConfig.direction === "ascending" ? 1 : -1;
        }
        return 0; // Equal
      });
    }
    // If sortConfig.key is null, return the original filtered order (which respects default fetch order)
    return sortableItems;
  }, [filteredApplications, sortConfig]);

  // Memo for ColumnView
  const { grouped: applicationsByStatusAll, searchFilteredCount } =
    useMemo(() => {
      // Apply search filter to the original applications list
      const searchFilteredApps = applications.filter((app) => {
        if (!searchQuery) return true;
        const query = searchQuery.toLowerCase();
        switch (searchCategory) {
          case "Company":
            return app.company_name?.toLowerCase().includes(query);
          case "Position":
            return app.job_name?.toLowerCase().includes(query);
          case "Job ID":
            return app.job_id?.toLowerCase().includes(query);
          case "All":
          default:
            return (
              app.company_name?.toLowerCase().includes(query) ||
              app.job_name?.toLowerCase().includes(query) ||
              app.job_id?.toLowerCase().includes(query)
            );
        }
      });

      // Group the search-filtered applications by status
      const grouped: { [key: string]: JobApplication[] } = {
        Applied: [],
        Interview: [],
        Offer: [],
        Rejection: [],
        OA: [],
        Other: [],
      };
      searchFilteredApps.forEach((app) => {
        const status = app.application_status || "Other";
        if (grouped[status]) {
          grouped[status].push(app);
        } else {
          grouped.Other.push(app); // Fallback for unexpected statuses
        }
      });
      // Return both grouped data and the count after search filtering
      return { grouped, searchFilteredCount: searchFilteredApps.length };
    }, [applications, searchQuery, searchCategory]); // Depend on applications AND search state

  const handleCycleChange = (value: string) => {
    if (value === "new") {
      setShowCreateCycleModal(true);
    } else {
      const selectedCycle = cycles.find((cycle) => cycle.label === value);
      setCurrentCycle(selectedCycle || null);
      if (selectedCycle) {
        localStorage.setItem("lastSelectedCycle", selectedCycle.label);
      }
    }
  };

  const handleDeleteCycle = async (cycleId: string) => {
    if (currentCycle?.label === cycleId) {
      setShowDeleteCycleModal(true);
    }
  };

  const handleConfirmDeleteCycle = async (cycleId: string) => {
    setCycles((prev) => {
      const updatedCycles = prev.filter((cycle) => cycle.label !== cycleId);
      if (updatedCycles.length === 0) {
        setCurrentCycle(null);
        localStorage.removeItem("lastSelectedCycle");
      } else if (currentCycle?.label === cycleId) {
        const newCurrentCycle = updatedCycles[0];
        setCurrentCycle(newCurrentCycle);
        localStorage.setItem("lastSelectedCycle", newCurrentCycle.label);
      }
      return updatedCycles;
    });
  };

  const handleEditCycle = async (cycleId: string) => {
    if (currentCycle?.label === cycleId) {
      setShowEditCycleModal(true);
    }
  };

  const handleEditCycleModalClose = async () => {
    setShowEditCycleModal(false);
    if (currentCycle) {
      const updatedCycles = cycles.map((cycle) =>
        cycle.label === currentCycle.label ? currentCycle : cycle,
      );
      setCycles(updatedCycles);
    }
  };
  const areaChartData = React.useMemo(() => {
    if (applications.length === 0) return [];
    const now = new Date();
    const thirtyDaysAgo = new Date(now);
    thirtyDaysAgo.setDate(now.getDate() - 30);
    // Set to the beginning of the day for accurate comparison
    thirtyDaysAgo.setHours(0, 0, 0, 0);

    const filtered = applications.filter((app) => {
      const createdAt = new Date(app.created_at);
      return createdAt >= thirtyDaysAgo;
    });
    const grouped: { [key: string]: number } = {};
    filtered.forEach((app) => {
      const date = new Date(app.created_at).toISOString().split("T")[0];
      grouped[date] = (grouped[date] || 0) + 1;
    });
    const data = Object.entries(grouped).map(([date, count]) => ({
      date,
      applications: count,
    }));
    return data.sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );
  }, [applications]);

  // Callback to handle editing an application
  const handleEditApplication = (application: JobApplication) => {
    setEditingApplication(application);
    setShowEditApplicationModal(true);
  };

  // Handler for Add New button click
  const handleAddNewClick = () => {
    setShowCreateApplicationModal(true);
  };

  if (cycles.length > 0 && loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-[#684313] to-[#EAD898]">
        <Navbar />
        <div className="max-w-7xl mx-auto py-16 px-4 sm:px-6 lg:px-8 pt-20">
          <div className="text-center">
            <div className="mt-10">
              <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-current border-r-transparent" />
              <p className="mt-4 text-lg text-gray-500">
                Loading your applications...
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#684313] to-[#EAD898]">
      <Navbar />
      <div className="max-w-7xl mx-auto pb-10 px-4 sm:px-6 lg:px-8 pt-10">
        <div className="md:flex md:items-center md:justify-between mb-8">
          <div className="flex-1 min-w-0">
            <h2 className="text-2xl font-bold leading-7 text-white sm:text-3xl sm:truncate">
              Job Applications
            </h2>
          </div>
          <div className="mt-4 flex items-center space-x-4 md:mt-0">
            <div className="flex items-center space-x-2">
              <Label
                htmlFor="view-mode"
                className="text-sm font-medium text-gray-200"
              >
                List
              </Label>
              <Switch
                data-cy="switch-view-mode"
                id="view-mode"
                className="bg-black data-[state=checked]:bg-black data-[state=unchecked]:bg-black"
                checked={viewMode === "column"}
                onCheckedChange={(checked: boolean) =>
                  setViewMode(checked ? "column" : "list")
                }
              />
              <Label
                htmlFor="view-mode"
                className="text-sm font-medium text-gray-200"
              >
                Column
              </Label>
            </div>
          </div>
          <div className="flex items-center space-x-4 md:ml-8">
            <div className="flex items-center md:px-4 py-2">
              <span className="text-sm font-medium text-gray-200 mr-2">
                Current Cycle:
              </span>
              <Select
                value={currentCycle?.label || ""}
                onValueChange={(value) => handleCycleChange(value)}
              >
                <SelectTrigger
                  className="bg-gray-800 text-white border-none"
                  data-testid="cycle-select"
                  data-cy="cycle-select"
                >
                  <SelectValue
                    placeholder={
                      cycles.length === 0 ? "No Selected Cycle" : "Select Cycle"
                    }
                  />
                </SelectTrigger>
                <SelectContent className="bg-gray-800 text-white border border-gray-700">
                  {cycles.map((cycle) => (
                    <SelectItem key={cycle.value} value={cycle.label}>
                      {cycle.value}
                    </SelectItem>
                  ))}
                  <SelectItem value="new" data-cy="new-cycle">
                    Create New Cycle
                  </SelectItem>
                </SelectContent>
              </Select>
              {currentCycle && (
                <>
                  <span
                    onClick={() => handleEditCycle(currentCycle.label)}
                    className="flex items-center justify-center bg-white rounded-lg p-2 cursor-pointer ml-3 hover:bg-gray-100 transition-transform transform hover:scale-110 shadow-sm"
                    data-cy="edit-cycle-button"
                  >
                    <Pencil className="text-black" size={20} />
                  </span>
                  <span
                    onClick={() => handleDeleteCycle(currentCycle.label)}
                    className="flex items-center justify-center bg-white rounded-lg p-2 cursor-pointer ml-3 hover:bg-gray-100 transition-transform transform hover:scale-110 shadow-sm"
                    data-cy="delete-cycle-button"
                  >
                    <Trash2
                      className="text-red-500 hover:text-red-700"
                      size={20}
                    />
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div className="rounded-md bg-red-50 p-4 mb-6">
            <div className="flex">
              <div className="ml-3">
                <h3 className="text-sm font-medium text-red-800">{error}</h3>
              </div>
            </div>
          </div>
        )}

        {currentCycle && applications.length === 0 && !loading ? (
          <div className="text-center">
            <DashboardControls
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              searchCategory={searchCategory}
              setSearchCategory={setSearchCategory}
              searchCategories={searchCategories}
              currentCycle={currentCycle}
              cycles={cycles}
              userId={session?.user?.id || ""}
              areaChartData={areaChartData}
              stats={stats}
              sankeyInputText={sankeyInputText}
              onAddNewClick={handleAddNewClick}
            />
            <svg
              className="mx-auto h-12 w-12 text-white"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M9 13h6m-3-3v6m-9 1V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"
              />
            </svg>

            <h3 className="mt-2 text-sm font-medium text-white">
              No applications found
            </h3>

            <p className="mt-1 text-sm text-gray-200">
              No job applications available.
            </p>
          </div>
        ) : viewMode === "list" ? (
          <>
            <StatusFilter
              statusFilter={statusFilter}
              setStatusFilter={setStatusFilter}
              statusCounts={stats}
            />
            <DashboardControls
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              searchCategory={searchCategory}
              setSearchCategory={setSearchCategory}
              searchCategories={searchCategories}
              currentCycle={currentCycle}
              cycles={cycles}
              userId={session?.user?.id || ""}
              areaChartData={areaChartData}
              stats={stats}
              sankeyInputText={sankeyInputText}
              onAddNewClick={handleAddNewClick}
            />

            {sortedApplications.length > 0 ? (
              <ListView
                applications={sortedApplications}
                statusColors={statusColors}
                onEditApplication={handleEditApplication}
                requestSort={requestSort}
                sortConfig={sortConfig}
                onDelete={() => setRefreshCounter((prev) => prev + 1)}
              />
            ) : (
              <div className="text-center py-12">
                <p className="mt-1 text-lg text-gray-600">
                  No applications found matching your current filters.
                </p>
              </div>
            )}
          </>
        ) : (
          <>
            <DashboardControls
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              searchCategory={searchCategory}
              setSearchCategory={setSearchCategory}
              searchCategories={searchCategories}
              currentCycle={currentCycle}
              cycles={cycles}
              userId={session?.user?.id || ""}
              areaChartData={areaChartData}
              stats={stats}
              sankeyInputText={sankeyInputText}
              onAddNewClick={handleAddNewClick}
            />

            {searchFilteredCount > 0 ? (
              <ColumnView
                data-testid="column-view"
                applicationsByStatus={applicationsByStatusAll}
                statusColors={statusColors}
                onEditApplication={handleEditApplication}
                onUpdate={(updatedApp) =>
                  setApplications((prev) =>
                    prev.map((app) =>
                      app.id === updatedApp.id
                        ? { ...app, ...updatedApp, logo_url: app.logo_url }
                        : app,
                    ),
                  )
                }
                onDelete={() => setRefreshCounter((prev) => prev + 1)}
              />
            ) : (
              <div className="text-center py-12">
                <p className="mt-1 text-lg text-gray-600">
                  {searchQuery
                    ? "No applications match your search."
                    : "No applications to display in board view."}
                </p>
              </div>
            )}
          </>
        )}
      </div>

      <CreateCycleModal
        show={showCreateCycleModal}
        onClose={() => setShowCreateCycleModal(false)}
        userId={session?.user?.id || ""}
        onCreateCycle={(newCycle) => {
          setCycles((prev) => [...prev, newCycle]);
          setCurrentCycle(newCycle);
          localStorage.setItem("lastSelectedCycle", newCycle.label);
        }}
      />

      {showCreateApplicationModal && session?.user?.id && (
        <CreateApplicationModal
          show={showCreateApplicationModal}
          onClose={() => setShowCreateApplicationModal(false)}
          onCreateApplication={() => {
            setRefreshCounter((prev) => prev + 1);
            setShowCreateApplicationModal(false);
          }}
          userId={session.user.id}
          cycleId={currentCycle?.label ? Number(currentCycle.label) : undefined}
        />
      )}

      {showEditApplicationModal && editingApplication && (
        <EditApplicationModal
          show={showEditApplicationModal}
          onClose={() => setShowEditApplicationModal(false)}
          application={editingApplication}
          onUpdate={(updatedApplication) => {
            setApplications((prev) =>
              prev.map((app) =>
                app.id === updatedApplication.id ? updatedApplication : app,
              ),
            );
            setRefreshCounter((prev) => prev + 1);
            setShowEditApplicationModal(false);
          }}
        />
      )}

      {showDeleteCycleModal && (
        <DeleteCycleModal
          show={showDeleteCycleModal}
          onClose={() => {
            setShowDeleteCycleModal(false);
          }}
          cycleId={currentCycle?.label ?? ""}
          cycleName={currentCycle?.value ?? ""}
          onDelete={handleConfirmDeleteCycle}
        />
      )}

      {showEditCycleModal && (
        <EditCycleModal
          show={showEditCycleModal}
          onClose={() => setShowEditCycleModal(false)}
          cycleId={currentCycle?.label ?? ""}
          cycleName={currentCycle?.value ?? ""}
          onEdit={() => {
            handleEditCycleModalClose();
            setRefreshCounter((prev) => prev + 1);
          }}
          userId={session?.user?.id ?? ""}
        />
      )}
      <Chatbot />
    </div>
  );
};

export default Dashboard;
