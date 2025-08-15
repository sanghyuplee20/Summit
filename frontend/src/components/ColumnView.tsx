/** @type {import('react').FC} */
import React, { useEffect, useState } from "react";
import {
  DragDropContext,
  Droppable,
  Draggable,
  DropResult,
} from "@hello-pangea/dnd";
import ApplicationCard from "./ApplicationCard";
import { JobApplication } from "../types/jobs";
import supabase from "@/lib/supabaseClient";
import confetti from "canvas-confetti";
import toast from "react-hot-toast";

interface ColumnViewProps {
  applicationsByStatus: Record<string, (JobApplication & { order?: number })[]>;
  statusColors: Record<string, string>;
  onDelete?: (id: string) => void;
  onEditApplication?: (application: JobApplication) => void;
  onUpdate?: (updatedApplication: JobApplication) => void;
}

const statuses = ["Rejection", "Applied", "OA", "Interview", "Offer", "Other"];

const STATUS_RANK: Record<string, number> = {
  Rejection: 0,
  Other: 0,
  Applied: 1,
  OA: 2,
  Interview: 3,
  Offer: 4,
};

const REJECTION_MESSAGES = [
  "Every 'no' brings you closer to the right 'yes.' Keep going!",
  "This one wasn’t a fit, but your perfect role is still out there.",
  "You’re learning, growing, and getting stronger with each try.",
  "Great things take time — stay patient and persistent.",
  "Every expert was once a beginner who didn’t give up.",
  "Rejection is just redirection. Something better awaits.",
  "You’ve got the skills — now it’s just about the match.",
  "Even the best had setbacks before success.",
  "This 'no' doesn’t define you. Your worth is far beyond a single outcome.",
  "Keep building. Keep believing. You’re doing great.",
  "Sometimes we win, sometimes we learn. This is the latter.",
  "You’ve got this. One step at a time.",
  "Resilience is your superpower. Use it.",
  "Progress isn’t linear. But you’re still climbing.",
  "A closed door means you're one step closer to the open one.",
  "Rejection is proof you’re trying. Keep showing up.",
  "You're not starting over — you're starting smarter.",
  "You’re not behind. You’re just getting warmed up.",
  "Take the lesson. Leave the doubt.",
  "Don't let one setback shake your vision — you’re on your way.",
];

const ColumnView: React.FC<ColumnViewProps> = ({
  applicationsByStatus,
  statusColors,
  onDelete,
  onEditApplication,
  onUpdate,
}) => {
  const [columns, setColumns] = useState(applicationsByStatus);

  useEffect(() => {
    const sorted: typeof applicationsByStatus = {};
    for (const status in applicationsByStatus) {
      sorted[status] = [...applicationsByStatus[status]].sort(
        (a, b) => (a.order ?? Infinity) - (b.order ?? Infinity),
      );
    }
    setColumns(sorted);
  }, [applicationsByStatus]);

  const handleDragEnd = async (result: DropResult) => {
    const { source, destination, draggableId } = result;
    if (!destination) return;

    const fromStatus = source.droppableId;
    const toStatus = destination.droppableId;

    const draggedApp = columns[fromStatus].find(
      (app) => app.id.toString() === draggableId,
    );
    if (!draggedApp) return;

    const sourceItems = Array.from(columns[fromStatus]);
    const destItems =
      fromStatus === toStatus ? sourceItems : Array.from(columns[toStatus]);
    const [movedApp] = sourceItems.splice(source.index, 1);
    if (fromStatus !== toStatus) movedApp.application_status = toStatus;
    destItems.splice(destination.index, 0, movedApp);

    // Adjust the order of each item based on new position
    destItems.forEach((item, idx) => (item.order = idx));
    if (fromStatus !== toStatus) {
      sourceItems.forEach((item, idx) => (item.order = idx));
    }

    const updated = {
      ...columns,
      [fromStatus]: fromStatus === toStatus ? destItems : sourceItems,
      [toStatus]: destItems,
    };
    setColumns(updated);

    const fullOrderUpdates = destItems.map((app) =>
      supabase
        .from("applications")
        .update({ order: app.order })
        .eq("id", app.id),
    );
    if (fromStatus !== toStatus) {
      fullOrderUpdates.push(
        ...sourceItems.map((app) =>
          supabase
            .from("applications")
            .update({ order: app.order })
            .eq("id", app.id),
        ),
      );
    }

    await Promise.all(fullOrderUpdates);

    if (fromStatus !== toStatus) {
      const { data, error } = await supabase
        .from("applications")
        .update({ application_status: toStatus })
        .eq("id", movedApp.id)
        .select()
        .single();

      if (error) {
        console.error("Supabase update failed:", error.message);
      } else if (data) {
        onUpdate?.({ ...data, order: destination.index });
      }

      if (STATUS_RANK[toStatus] > STATUS_RANK[fromStatus]) {
        requestAnimationFrame(() => {
          confetti({
            particleCount: 100 + 50 * STATUS_RANK[toStatus] ** 2,
            spread: 20 + 30 * STATUS_RANK[toStatus],
            angle: 90,
            origin: { y: 0.6 },
          });
        });
      }

      if (toStatus === "Rejection") {
        const message =
          REJECTION_MESSAGES[
            Math.floor(Math.random() * REJECTION_MESSAGES.length)
          ];
        toast(message, {
          icon: "💪",
          duration: 5000,
          style: {
            fontSize: "1.1rem",
            padding: "12px 16px",
          },
        });
      }
    }
  };

  return (
    <DragDropContext onDragEnd={handleDragEnd} data-testid="drag-drop-context">
      <div
        className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3 h-full"
        data-testid="column-view"
      >
        {statuses.map((status) => (
          <Droppable droppableId={status} key={status}>
            {(provided, snapshot) => (
              <div
                className={`rounded-lg p-4 flex flex-col h-[calc(100vh-12rem)] transition-colors ${
                  snapshot.isDraggingOver ? "bg-blue-100" : "bg-gray-100"
                }`}
                data-testid={`droppable-${status}`}
              >
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium text-gray-900">{status}</h3>
                  <span
                    className={`px-2 py-1 text-xs font-semibold rounded-full ${
                      statusColors[status] || "bg-gray-200"
                    }`}
                  >
                    {columns[status]?.length || 0}
                  </span>
                </div>

                <div
                  ref={provided.innerRef}
                  {...provided.droppableProps}
                  className="flex-1 overflow-y-auto pt-2 scrollbar-none [-ms-overflow-style:'none'] [scrollbar-width:'none'] [&::-webkit-scrollbar]:hidden"
                >
                  {columns[status]?.map((app, index) => (
                    <Draggable
                      key={app.id.toString()}
                      draggableId={app.id.toString()}
                      index={index}
                    >
                      {(provided) => (
                        <div
                          ref={provided.innerRef}
                          {...provided.draggableProps}
                          {...provided.dragHandleProps}
                          className="mb-3"
                          data-testid={`draggable-${app.id}`}
                        >
                          <ApplicationCard
                            application={app}
                            onDelete={onDelete}
                            onEditApplication={onEditApplication}
                          />
                        </div>
                      )}
                    </Draggable>
                  ))}
                  {provided.placeholder}
                </div>
              </div>
            )}
          </Droppable>
        ))}
      </div>
    </DragDropContext>
  );
};

export default ColumnView;
