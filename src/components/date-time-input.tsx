import * as React from "react";
import { format, parse, isValid } from "date-fns";
import { es } from "date-fns/locale";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Calendar as CalendarIcon, Clock } from "lucide-react";
import { cn } from "@/lib/utils";

interface DateTimeInputProps {
  value: string; // datetime-local format: "YYYY-MM-DDTHH:MM"
  onChange: (value: string) => void;
  required?: boolean;
}

function parseDatetimeLocal(value: string): { date: Date | undefined; time: string } {
  if (!value) return { date: undefined, time: "12:00" };
  const [datePart, timePart] = value.split("T");
  const date = parse(datePart, "yyyy-MM-dd", new Date());
  return {
    date: isValid(date) ? date : undefined,
    time: timePart ?? "12:00",
  };
}

function toDatetimeLocal(date: Date | undefined, time: string): string {
  if (!date || !isValid(date)) return "";
  const datePart = format(date, "yyyy-MM-dd");
  return `${datePart}T${time}`;
}

export function DateTimeInput({ value, onChange, required }: DateTimeInputProps) {
  const { date, time } = React.useMemo(() => parseDatetimeLocal(value), [value]);
  const [open, setOpen] = React.useState(false);

  function handleDateSelect(selected: Date | undefined) {
    onChange(toDatetimeLocal(selected, time));
    if (selected) setOpen(false);
  }

  function handleTimeChange(e: React.ChangeEvent<HTMLInputElement>) {
    onChange(toDatetimeLocal(date, e.target.value));
  }

  return (
    <div className="flex flex-col gap-2">
      {/* Date picker */}
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type="button"
            className={cn(
              "w-full flex items-center gap-2 px-3 py-2 rounded-lg border border-[#2a2a2a] bg-[#111] text-[13px] transition-colors hover:border-[#444]",
              date ? "text-[#f5f5f5]" : "text-[#444]"
            )}
          >
            <CalendarIcon size={14} strokeWidth={1.5} className="text-[#555] shrink-0" />
            {date ? format(date, "d MMM yyyy", { locale: es }) : "Selecciona una fecha"}
          </button>
        </PopoverTrigger>
        <PopoverContent
          className="p-0 border-[#2a2a2a] bg-[#1a1a1a] shadow-xl"
          align="start"
          sideOffset={4}
        >
          <Calendar
            mode="single"
            selected={date}
            onSelect={handleDateSelect}
            locale={es}
            disabled={(d) => d < new Date(new Date().setHours(0, 0, 0, 0))}
            classNames={{
              month_caption: "relative mx-10 mb-1 flex h-9 items-center justify-center z-20 text-[#f5f5f5]",
              caption_label: "text-[13px] font-medium text-[#f5f5f5]",
              button_previous: "size-9 p-0 text-[#555] hover:text-[#f5f5f5] hover:bg-[#222] rounded-lg flex items-center justify-center",
              button_next: "size-9 p-0 text-[#555] hover:text-[#f5f5f5] hover:bg-[#222] rounded-lg flex items-center justify-center",
              weekday: "size-9 p-0 text-[11px] font-medium text-[#444]",
              day: "group size-9 px-0 text-sm",
              day_button: "relative flex size-9 items-center justify-center rounded-lg text-[#ccc] hover:bg-[#222] hover:text-[#f5f5f5] group-data-[selected]:bg-white group-data-[selected]:text-[#0a0a0a] group-data-[disabled]:text-[#333] group-data-[outside]:text-[#333] focus:outline-none",
              today: "*:after:bg-[#555]",
            }}
          />
        </PopoverContent>
      </Popover>

      {/* Time picker */}
      <div className="relative">
        <input
          type="time"
          value={time}
          onChange={handleTimeChange}
          required={required && !date}
          step={60}
          className="w-full bg-[#111] border border-[#2a2a2a] rounded-lg pl-8 pr-3 py-2 text-[13px] text-[#f5f5f5] focus:outline-none focus:border-[#444] focus:bg-[#0a0a0a] transition-colors [color-scheme:dark]"
        />
        <Clock size={14} strokeWidth={1.5} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#555] pointer-events-none" />
      </div>

      {/* Preview */}
      {date && (
        <p className="text-[11px] text-[#444] px-1">
          {format(date, "EEEE d 'de' MMMM yyyy", { locale: es })} · {time}
        </p>
      )}
    </div>
  );
}
