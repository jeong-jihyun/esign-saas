declare module "subset-font" { export default function subset(font: Buffer, text: string, o: { targetFormat: "truetype" }): Promise<Buffer>; }
