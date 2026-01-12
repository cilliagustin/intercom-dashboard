"use client";

import * as React from "react";
import { X, ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type TourStep = {
  title: string;
  subtitle?: string;
  body: string[];
  bullets?: string[];
  closeLine?: string;
  imageSrc: string;
};

const TOUR_STEPS: TourStep[] = [
  {
    title: "Howdy, partner",
    subtitle:
      "Your cowboy guide (can’t say my name, them pesky lawyers, but you know who I am)",
    body: [
      "Well hey there, partner. Welcome to the dashboard. I’d introduce myself proper, but you know how it goes, those pesky lawyers won’t let me say my name. Still… you know who I am.",
      "I’m here to help you:",
    ],
    bullets: [
      "See what’s goin’ on across all conversations",
      "Spot patterns fast",
      "Follow the trail from trends to real threads",
      "Fix anything that ain’t quite right",
    ],
    closeLine: "Alright. Saddle up and let’s ride.",
    imageSrc: "/modal-image/image-1.png",
  },
  {
    title: "Your navigation chart",
    subtitle: "I may be a cowboy, but I can sail this ship too",
    body: [
      "That sidebar is your navigation chart. Think of it like the map on a ship: it keeps you pointed the right way, even when the waters get choppy.",
      "What you can do:",
    ],
    bullets: [
      "Collapse it when you want more open sea to focus",
      "Expand it when you want the full map in front of you",
      "Keep it how you like it, it stays that way while you cruise around",
    ],
    closeLine: "No matter where you’re headed, this chart keeps you on course.",
    imageSrc: "/modal-image/image-2.jpg",
  },
  {
    title: "Home",
    subtitle: "Where I start when I want the big picture",
    body: [
      "This is where I go to answer: “What’s happenin’?” and “What should I look at next?”",
      "You’ll use Home to:",
    ],
    bullets: [
      "Pick a date range and explore what changed",
      "Spot trends in volume, sentiment, flags, products, customers, and orgs",
      "Decide what’s worth diggin’ into deeper",
    ],
    closeLine: "Home shows you the smoke. Next, you follow it to the fire.",
    imageSrc: "/modal-image/image-3.png",
  },
  {
    title: "Conversations",
    subtitle: "When I know what I’m huntin’ for",
    body: [
      "This is my all-conversations view. I come here when I want to search the whole frontier and narrow things down.",
      "You’ll use Conversations to:",
    ],
    bullets: [
      "Filter by date range, org, customer, sentiment, flags, and products",
      "Combine filters until the results are just right",
      "Sort and browse until you find the exact conversation you need",
      "Open a conversation when you want the full story",
    ],
    closeLine: "If Home is for discovery, Conversations is for precision.",
    imageSrc: "/modal-image/image-4.png",
  },
  {
    title: "Edit Conversation",
    subtitle: "Where we make things right",
    body: [
      "When something’s mislabeled, this is where I step in and fix it clean.",
      "You’ll use Edit Conversation to:",
    ],
    bullets: [
      "Correct sentiment when it’s off",
      "Fix flags and products when they’re missing or incorrect",
      "Leave clear reasons so anybody can understand why the change was made",
    ],
    closeLine: "Clean edits, clear reasons. That’s how we keep the trail honest.",
    imageSrc: "/modal-image/image-5.png",
  },
  {
    title: "Customers",
    subtitle: "The customer roll call",
    body: [
      "This page is a full list of customers. I use it when I want to browse the whole customer set and find who’s worth a closer look.",
      "You’ll use Customers to:",
    ],
    bullets: [
      "Browse and search for a customer",
      "Get a quick feel for who’s most active lately",
      "Click a customer to open their details and see their patterns over time",
      "Follow the trail from those patterns to the exact conversations behind them",
    ],
    closeLine: "First you find the customer. Then you learn their whole story.",
    imageSrc: "/modal-image/image-6.png",
  },
  {
    title: "Organizations",
    subtitle: "The ranch list",
    body: [
      "This page is a full list of organizations. I use it when I want to see which orgs are active, which ones are spiking, and which ones keep showin’ up.",
      "You’ll use Organizations to:",
    ],
    bullets: [
      "Browse and search for an organization",
      "Get a quick feel for which orgs have the most activity",
      "Click an org to open its details and see org-wide patterns",
      "See which customers are involved, and trace trends back to real conversations",
    ],
    closeLine: "If the whole ranch is feelin’ it, start here.",
    imageSrc: "/modal-image/image-7.png",
  },
  {
    title: "One more thing I almost forgot, partner",
    subtitle: "Charts ain’t just pictures, they’re doors",
    body: [
      "Here’s the secret sauce: on most pages, you can click the charts.",
      "When you click a chart, you drill down to the actual conversations behind that point, bar, or slice.",
      "That drilldown is how you:",
    ],
    bullets: [
      "Go from a trend to the exact conversations causing it",
      "Open a conversation and see the details",
      "Ride that trail all the way to Edit Conversation when something needs fixin’",
    ],
    closeLine: "Spot it in a chart. Pull up the conversations. Fix what’s wrong.",
    imageSrc: "/modal-image/image-8.png",
  },
  {
    title: "That’s all for now",
    subtitle: "You’re ready to ride (or sail)",
    body: [
      "Alright partner, that’s the tour. You’ve got the map, you’ve got the trail, and you’ve got the fix-it station when things get messy.",
      "If you ever feel turned around, just tap this Help button again and I’ll be right here.",
    ],
    closeLine: "Till next time, partner. See you down the trail.",
    imageSrc: "/modal-image/image-9.png",
  },
];

function Dots({ count, activeIndex }: { count: number; activeIndex: number }) {
  return (
    <div className="flex items-center justify-center gap-2">
      {Array.from({ length: count }).map((_, i) => (
        <span
          key={i}
          className={[
            "h-2 w-2 rounded-full transition-opacity",
            i === activeIndex ? "opacity-100" : "opacity-30",
            "bg-current",
          ].join(" ")}
          aria-hidden="true"
        />
      ))}
      <span className="sr-only">
        Step {activeIndex + 1} of {count}
      </span>
    </div>
  );
}

export function HelpTourModal({
  open,
  onOpenChange,
  initialStep = 0,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialStep?: number;
}) {
  const [stepIndex, setStepIndex] = React.useState(initialStep);

  React.useEffect(() => {
    if (open) setStepIndex(initialStep);
  }, [open, initialStep]);

  const step = TOUR_STEPS[stepIndex];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0">
        <div className="flex items-start justify-between gap-4 border-b px-6 py-5">
          <div className="min-w-0">
            <DialogHeader className="space-y-1">
              <DialogTitle className="text-2xl">{step.title}</DialogTitle>
              {step.subtitle ? (
                <DialogDescription className="text-base italic">
                  {step.subtitle}
                </DialogDescription>
              ) : null}
            </DialogHeader>
          </div>

         
        </div>

        <div className="grid grid-cols-1 gap-6 px-6 py-6 md:grid-cols-2">
          <div className="space-y-4">
            {step.body.map((p, idx) => (
              <p key={idx} className="text-sm leading-6 text-muted-foreground">
                {p}
              </p>
            ))}

            {step.bullets?.length ? (
              <ul className="space-y-2 pl-5 text-sm text-muted-foreground">
                {step.bullets.map((b, idx) => (
                  <li key={idx} className="list-disc">
                    {b}
                  </li>
                ))}
              </ul>
            ) : null}

            {step.closeLine ? (
              <p className="pt-2 text-sm font-medium">{step.closeLine}</p>
            ) : null}
          </div>

          {/* 1:1 images */}
          <div className="flex items-center justify-center">
            <div className="w-full max-w-[420px] overflow-hidden rounded-xl border bg-muted/30">
              <div className="p-3">
                <img
                  src={step.imageSrc}
                  alt=""
                  className="w-full rounded-lg object-cover aspect-square"
                  loading="lazy"
                />
              </div>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t px-6 py-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center justify-between gap-4 md:justify-start">
            <Button
              type="button"
              variant="outline"
              className="gap-2"
              onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
              disabled={isFirst}
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </Button>

            <Dots count={TOUR_STEPS.length} activeIndex={stepIndex} />
          </div>

          <div className="flex items-center justify-end gap-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => onOpenChange(false)}
            >
              Exit
            </Button>

            <Button
              type="button"
              className="gap-2"
              onClick={() => {
                if (isLast) onOpenChange(false);
                else setStepIndex((s) => Math.min(TOUR_STEPS.length - 1, s + 1));
              }}
            >
              {isLast ? "Done" : "Next"}
              {!isLast ? <ArrowRight className="h-4 w-4" /> : null}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
