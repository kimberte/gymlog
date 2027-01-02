const paths={
 up:"m6 15 6-6 6 6",
 left:"m15 6-6 6 6 6",
 right:"m9 6 6 6-6 6",
 forward:"M4 12h16m-6-6 6 6-6 6",
 back:"M20 12H4m6-6-6 6 6 6",
 plus:"M12 5v14M5 12h14",
 star:"m12 3 2.9 5.9 6.5.95-4.7 4.57 1.1 6.45L12 17.8l-5.8 3.07 1.1-6.45L2.6 9.85l6.5-.95Z",
 play:"M7 4l12 8-12 8Z",
 chevron:"m6 9 6 6 6-6",
 swap:"M3 7h17m-4-4 4 4-4 4M21 17H4m4-4-4 4 4 4",
 clock:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2",
 close:"M6 6l12 12M18 6 6 18",
 check:"m4 12 5 5L20 6",
 more:"M5 12h.1M12 12h.1M19 12h.1",
 edit:"m15 5 4 4M4 20l4-1L21 6l-3-3L5 16z",
 undo:"M4 10h10a6 6 0 0 1 6 6v2M9 5l-5 5 5 5",
 skip:"m5 5 10 7-10 7zM19 5v14",
 all:"M4 5h16M4 12h16M4 19h16",
 focus:"M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5M9 12h6"
};
export function GymIcon({name,size=18,open}:{name:keyof typeof paths;size?:number;open?:boolean}){
 return <svg aria-hidden="true" className="gl-workout-icon gym-icon" data-icon={name} data-open={open} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={name==="more"?3.8:2} strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>;
}

