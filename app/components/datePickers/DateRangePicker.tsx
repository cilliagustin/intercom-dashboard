"use client";

import * as React from "react";
import { format } from "date-fns";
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

function fmt(d: Date) {
  return format(d, "MMM d, yyyy");
}

export function DateRangePicker({
  value,
  onChange,
  numberOfMonths = 2,
  className,
  placeholder = "Pick a date range",
}: Props) {
  const [open, setOpen] = React.useState(false);

  const [draft, setDraft] = React.useState<DateRange | undefined>(value);
  const [phase, setPhase] = React.useState<Phase>("pickFrom");
  const [anchorFrom, setAnchorFrom] = React.useState<Date | null>(null);

  const [hoveredDay, setHoveredDay] = React.useState<Date | null>(null);

  React.useEffect(() => {
    if (!open) return;

    setDraft(value);
    setHoveredDay(null);
    setPhase("pickFrom");
    setAnchorFrom(null);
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
    setHoveredDay(null);
    setPhase("pickFrom");
    setAnchorFrom(null);
  }

  function handleDayClick(day: Date) {
    if (phase === "pickFrom") {
      setAnchorFrom(day);
      setPhase("pickTo");

      // show the clicked day as the new from (no to yet)
      const nextDraft: DateRange = { from: day, to: undefined };
      setDraft(nextDraft);
      setHoveredDay(null);
      return;
    }

    const anchor = anchorFrom;

    if (!anchor) {
      setAnchorFrom(day);
      setPhase("pickTo");
      setDraft({ from: day, to: undefined });
      setHoveredDay(null);
      return;
    }

    // clicked earlier than from => reset from and keep waiting for to
    if (day.getTime() < anchor.getTime()) {
      setAnchorFrom(day);
      setDraft({ from: day, to: undefined });
      setHoveredDay(null);
      return;
    }

    // clicked same or later => set to and close
    const finalRange: DateRange = { from: anchor, to: day };
    setDraft(finalRange);
    setHoveredDay(null);
    commitAndClose(finalRange);
  }

  const previewRange: DateRange | undefined = React.useMemo(() => {
    if (!open) return undefined;
    if (phase !== "pickTo") return undefined;
    if (!anchorFrom) return undefined;
    if (!hoveredDay) return undefined;

    // Hover earlier than from: no preview (because click would reset from)
    if (hoveredDay.getTime() < anchorFrom.getTime()) return undefined;

    return { from: anchorFrom, to: hoveredDay };
  }, [open, phase, anchorFrom, hoveredDay]);

  const modifiers = React.useMemo(() => {
    return {
      preview: previewRange,
      preview_start: (d: Date) => !!previewRange?.from && d.getTime() === previewRange.from.getTime(),
      preview_end: (d: Date) => !!previewRange?.to && d.getTime() === previewRange.to.getTime(),
    };
  }, [previewRange]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setHoveredDay(null);
          setPhase("pickFrom");
          setAnchorFrom(null);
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
            setHoveredDay((prev) => {
              if (prev && prev.getTime() === day.getTime()) return prev;
              return day;
            });
          }}
          onDayMouseLeave={() => setHoveredDay(null)}
          numberOfMonths={numberOfMonths}
          initialFocus
          modifiers={modifiers}
          modifiersClassNames={{
            preview: "bg-muted/70",
            preview_start: "rounded-l-md",
            preview_end: "rounded-r-md",
          }}
        />
      </PopoverContent>
    </Popover>
  );
}
