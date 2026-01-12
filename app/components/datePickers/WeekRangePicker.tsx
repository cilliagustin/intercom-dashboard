"use client";

import * as React from "react";
import { format, subMonths, startOfWeek, endOfWeek, isSameDay } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import type { DateRange } from "react-day-picker";

import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

type Props = {
  value: DateRange | undefined;
  onChange: (value: DateRange | undefined) => void;

  numberOfMonths?: number;
  className?: string;
  placeholder?: string;
};

type Phase = "pickFrom" | "pickTo";

const weekStartsOn = 0 as const; // Sunday

function snapWeekStart(d: Date) {
  return startOfWeek(d, { weekStartsOn });
}

function snapWeekEnd(d: Date) {
  return endOfWeek(d, { weekStartsOn });
}

function fmt(d: Date) {
  return format(d, "MMM d, yyyy");
}

export function WeekRangePicker({
  value,
  onChange,
  numberOfMonths = 2,
  className,
  placeholder = "Pick weeks",
}: Props) {
  const defaultMonth = subMonths(new Date(), 1);

  const [open, setOpen] = React.useState(false);

  // Draft selection while popover is open
  const [draft, setDraft] = React.useState<DateRange | undefined>(value);

  // Store ONLY the hovered week start (less re-renders, clicks work correctly)
  const [hoveredWeekStart, setHoveredWeekStart] = React.useState<Date | null>(null);

  const [phase, setPhase] = React.useState<Phase>("pickFrom");
  const [anchorFromWeekStart, setAnchorFromWeekStart] = React.useState<Date | null>(null);

  React.useEffect(() => {
    if (!open) return;

    setDraft(value);
    setHoveredWeekStart(null);
    setPhase("pickFrom");
    setAnchorFromWeekStart(null);
  }, [open, value]);

  const display = open ? draft : value;

  const label = React.useMemo(() => {
    if (!display?.from) return placeholder;
    if (!display.to) return fmt(display.from);
    return `${fmt(display.from)} - ${fmt(display.to)}`;
  }, [display, placeholder]);

  function commitAndClose(finalRange: DateRange) {
    onChange(finalRange);

    setOpen(false);
    setHoveredWeekStart(null);
    setPhase("pickFrom");
    setAnchorFromWeekStart(null);
  }

  function handleDayClick(day: Date) {
    const clickedWeekStart = snapWeekStart(day);
    const clickedWeekEnd = snapWeekEnd(day);

    if (phase === "pickFrom") {
      setAnchorFromWeekStart(clickedWeekStart);
      setPhase("pickTo");

      const nextDraft: DateRange = { from: clickedWeekStart, to: clickedWeekEnd };
      setDraft(nextDraft);
      setHoveredWeekStart(null);
      return;
    }

    const anchor = anchorFromWeekStart;

    if (!anchor) {
      setAnchorFromWeekStart(clickedWeekStart);
      setPhase("pickTo");

      const nextDraft: DateRange = { from: clickedWeekStart, to: clickedWeekEnd };
      setDraft(nextDraft);
      setHoveredWeekStart(null);
      return;
    }

    if (clickedWeekStart.getTime() < anchor.getTime()) {
      setAnchorFromWeekStart(clickedWeekStart);

      const nextDraft: DateRange = { from: clickedWeekStart, to: clickedWeekEnd };
      setDraft(nextDraft);
      setHoveredWeekStart(null);
      return;
    }

    const finalRange: DateRange = { from: anchor, to: clickedWeekEnd };
    setDraft(finalRange);
    setHoveredWeekStart(null);
    commitAndClose(finalRange);
  }

  const previewRange: DateRange | undefined = React.useMemo(() => {
    if (!open) return undefined;
    if (phase !== "pickTo") return undefined;
    if (!anchorFromWeekStart) return undefined;
    if (!hoveredWeekStart) return undefined;

    // Hovering earlier weeks shows no preview (because click would reset FROM)
    if (hoveredWeekStart.getTime() < anchorFromWeekStart.getTime()) return undefined;

    return { from: anchorFromWeekStart, to: snapWeekEnd(hoveredWeekStart) };
  }, [open, phase, anchorFromWeekStart, hoveredWeekStart]);

  const modifiers = React.useMemo(() => {
    return {
      preview: previewRange,
      preview_start: (d: Date) => !!previewRange?.from && isSameDay(d, previewRange.from),
      preview_end: (d: Date) => !!previewRange?.to && isSameDay(d, previewRange.to),
    };
  }, [previewRange]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setHoveredWeekStart(null);
          setPhase("pickFrom");
          setAnchorFromWeekStart(null);
          setDraft(value);
        }
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            "w-[320px] max-w-full justify-start text-left font-normal",
            !display?.from && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {label}
        </Button>
      </PopoverTrigger>

      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="range"
          selected={draft ?? value}
          onSelect={() => {}}
          onDayClick={handleDayClick}
          onDayMouseEnter={(day) => {
            const ws = snapWeekStart(day);
            setHoveredWeekStart((prev) => {
              if (prev && isSameDay(prev, ws)) return prev;
              return ws;
            });
          }}
          onDayMouseLeave={() => setHoveredWeekStart(null)}
          numberOfMonths={numberOfMonths}
          defaultMonth={defaultMonth}
          initialFocus
          modifiers={modifiers}
          modifiersClassNames={{
            // Darker hover preview
            preview: "bg-muted/70",
            preview_start: "rounded-l-md",
            preview_end: "rounded-r-md",
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
