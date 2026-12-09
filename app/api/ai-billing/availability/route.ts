import {NextResponse} from "next/server";
import {aiRelease} from "../../../lib/aiRelease";
export const dynamic="force-dynamic";
export async function GET(){return NextResponse.json(aiRelease(),{headers:{"Cache-Control":"no-store"}});}
