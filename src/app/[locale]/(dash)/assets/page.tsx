import { prisma } from "@/lib/db";

export default async function AssetsPage() {
  const items = await prisma.asset.findMany({ include: { license: true } });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Asset library</h1>
      <table className="w-full text-sm">
        <thead className="text-zinc-500">
          <tr>
            <th>Key</th>
            <th>Name</th>
            <th>License</th>
          </tr>
        </thead>
        <tbody>
          {items.map((a) => (
            <tr key={a.id} className="border-t border-zinc-800">
              <td className="py-2">{a.key}</td>
              <td>{a.name}</td>
              <td>{a.license.type}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}