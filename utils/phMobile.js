// Philippine mobile numbers: +63 then 10 digits starting with 9.
// Same rule as hris_mobile lib/data/ph_mobile.dart and hris_server.
// "0917 123 4567", "+63 917 123 4567" and "917-123-4567" all give "9171234567".
// Only a 0 / 63 in front of the 9 is dropped. Other digits stay visible (and are reported as
// wrong), so the field never looks like it ignores typing.
export const phMobileDigits = (v) => String(v ?? '').replace(/\D/g, '').replace(/^0*(?:63)?0*(?=9)/, '').slice(0, 10)
// True once what is typed can't become a mobile number (a lone 0, 6 or 63 still can).
export const phMobileWrong = (v) => {
  const d = phMobileDigits(v)
  return !!d && !d.startsWith('9') && !/^0*(?:6|63)?0*$/.test(d)
}
// "9171234567" → "917-123-4567"; also works while only part is typed.
export const phMobileDashed = (v) => {
  const d = phMobileDigits(v)
  return [d.slice(0, 3), d.slice(3, 6), d.slice(6)].filter(Boolean).join('-')
}
