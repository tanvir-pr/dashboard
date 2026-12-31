import { prisma } from "@/lib/db";

export default async function SoundsPage() {
  const items = await prisma.sound.findMany({ include: { license: true } });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Sound library</h1>
      <table className="w-full text-sm">
        <thead className="text-zinc-500">
          <tr>
            <th>Key</th>
            <th>Name</th>
            <th>License</th>
          </tr>
        </thead>
        <tbody>
          {items.map((s) => (
            <tr key={s.id} className="border-t border-zinc-800">
              <td className="py-2">{s.key}</td>
              <td>{s.name}</td>
              <td>{s.license.type}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}