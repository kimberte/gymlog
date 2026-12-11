import {NextResponse} from "next/server";import {ownerSession} from "../../../lib/ownerSession";
export const dynamic="force-dynamic";export async function GET(req:Request){try{return NextResponse.json({owner:!!(await ownerSession(req))},{headers:{"Cache-Control":"private, no-store"}})}catch{return NextResponse.json({owner:false},{headers:{"Cache-Control":"private, no-store"}})}}
