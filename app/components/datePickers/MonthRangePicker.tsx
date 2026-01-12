"use client";

import * as React from "react";
import { format, subMonths, startOfMonth, endOfMonth, isSameMonth } from "date-fns";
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

function monthStart(d: Date) {
  return startOfMonth(d);
}
function monthEnd(d: Date) {
  return endOfMonth(d);
}

export function MonthRangePicker({
  value,
  onChange,
  numberOfMonths = 2,
  className,
  placeholder = "Pick months",
}: Props) {
  const [open, setOpen] = React.useState(false);
  const defaultMonth = subMonths(new Date(), 1);

  const [draft, setDraft] = React.useState<DateRange | undefined>(value);
  const [phase, setPhase] = React.useState<Phase>("pickFrom");
  const [anchorFromMonthStart, setAnchorFromMonthStart] = React.useState<Date | null>(null);

  // hover preview uses only the hovered MONTH start
  const [hoveredMonthStart, setHoveredMonthStart] = React.useState<Date | null>(null);

  React.useEffect(() => {
    if (!open) return;

    setDraft(value);
    setHoveredMonthStart(null);
    setPhase("pickFrom");
    setAnchorFromMonthStart(null);
  }, [open, value]);

  const display = open ? draft : value;

  const label = React.useMemo(() => {
    if (!display?.from) return placeholder;
    if (!display.to) return format(display.from, "MMM yyyy");
    return `${format(display.from, "MMM d, yyyy")} - ${format(display.to, "MMM d, yyyy")}`;
  }, [display, placeholder]);

  function commitAndClose(finalRange: DateRange) {
    onChange(finalRange);

    setOpen(false);
    setHoveredMonthStart(null);
    setPhase("pickFrom");
    setAnchorFromMonthStart(null);
  }

  function handleDayClick(day: Date) {
    const clickedFrom = monthStart(day);
    const clickedTo = monthEnd(day);

    if (phase === "pickFrom") {
      setAnchorFromMonthStart(clickedFrom);
      setPhase("pickTo");

      // show only the FROM month selected, waiting for TO month
      setDraft({ from: clickedFrom, to: undefined });
      setHoveredMonthStart(null);
      return;
    }

    const anchor = anchorFromMonthStart;

    if (!anchor) {
      setAnchorFromMonthStart(clickedFrom);
      setPhase("pickTo");
      setDraft({ from: clickedFrom, to: undefined });
      setHoveredMonthStart(null);
      return;
    }

    // if click is in same month as anchor => one-month range and close
    if (isSameMonth(day, anchor)) {
      const finalRange: DateRange = { from: anchor, to: monthEnd(anchor) };
      setDraft(finalRange);
      setHoveredMonthStart(null);
      commitAndClose(finalRange);
      return;
    }

    // earlier month than anchor => reset FROM month and keep waiting for TO
    if (clickedFrom.getTime() < anchor.getTime()) {
      setAnchorFromMonthStart(clickedFrom);
      setDraft({ from: clickedFrom, to: undefined });
      setHoveredMonthStart(null);
      return;
    }

    // later month => set TO month end and close
    const finalRange: DateRange = { from: anchor, to: clickedTo };
    setDraft(finalRange);
    setHoveredMonthStart(null);
    commitAndClose(finalRange);
  }

  const previewRange: DateRange | undefined = React.useMemo(() => {
    if (!open) return undefined;
    if (phase !== "pickTo") return undefined;
    if (!anchorFromMonthStart) return undefined;
    if (!hoveredMonthStart) return undefined;

    // Hover earlier than from-month: no preview (because click would reset FROM)
    if (hoveredMonthStart.getTime() < anchorFromMonthStart.getTime()) return undefined;

    return { from: anchorFromMonthStart, to: monthEnd(hoveredMonthStart) };
  }, [open, phase, anchorFromMonthStart, hoveredMonthStart]);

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
          setHoveredMonthStart(null);
          setPhase("pickFrom");
          setAnchorFromMonthStart(null);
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
            const ms = monthStart(day);
            setHoveredMonthStart((prev) => {
              if (prev && isSameMonth(prev, ms)) return prev;
              return ms;
            });
          }}
          onDayMouseLeave={() => setHoveredMonthStart(null)}
          numberOfMonths={numberOfMonths}
          defaultMonth={defaultMonth}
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
