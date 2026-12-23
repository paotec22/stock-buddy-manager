import { Phone, MapPin } from "lucide-react";
import { DEFAULT_ORGANIZATION } from "@/config/organization";

export const InvoiceFooter = () => {
  return (
    <footer className="bg-[#2563EB] text-white py-3.5 px-4 sm:px-8 text-xs sm:text-sm rounded-xl flex flex-col sm:flex-row items-center justify-between gap-2 shadow-xs print:static print:w-full print:bg-[#2563EB] print:text-white print:rounded-lg print:py-2.5 print:px-4 print:mt-1">
      <div className="flex items-center gap-1.5 flex-wrap justify-center sm:justify-start">
        <Phone className="h-3.5 w-3.5 shrink-0 opacity-85" />
        {DEFAULT_ORGANIZATION.phones.map((phone, idx) => (
          <span key={phone} className="inline-flex items-center gap-1.5">
            <a href={`tel:${phone}`} className="hover:underline active:opacity-80">
              {phone}
            </a>
            {idx < DEFAULT_ORGANIZATION.phones.length - 1 && <span>,</span>}
          </span>
        ))}
      </div>
      <div className="flex items-center gap-1.5 text-center sm:text-right">
        <MapPin className="h-3.5 w-3.5 shrink-0 opacity-85" />
        <span>{DEFAULT_ORGANIZATION.address}</span>
      </div>
    </footer>
  );
};
