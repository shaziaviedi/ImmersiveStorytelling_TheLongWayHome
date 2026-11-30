# Market pedestrian movement

The old crowd reused three loops and projected shared vertices onto the same navigation grid. More significantly, the hidden source `Laundry` group was incorrectly treated as a solid footprint spanning almost the entire plaza. It left only a narrow eastern strip available to pedestrians. Hidden/overhead clutter is now excluded from NPC ground obstacles. The environment and player collision map are unchanged.

The existing 15 walkers and two stationary bystanders are retained. Walkers receive independently seeded destinations, distributed safe spawns, individual speeds, gait phases and brief pauses. Completed circuits generate new routes across the connected, walkable plaza. Slight right-side lane preferences help opposite directions pass. Local steering checks swept body separation and all solid footprints; pedestrian centres remain at least 0.58 m apart. Player avoidance can move away even when the player steps into personal space. Occupied destinations are replaced by connected safe alternatives rather than attracting a queue. Blocked walkers use nearby passing pockets and bounded route repair.

Seller, food, scrap pickup, produce and begging reservations remain excluded from pedestrian routes. A small extra NPC clearance closes a narrow slit between two interaction reservations that otherwise attracted opposing queues. No player route or scene layout was changed.

Pathfinding runs at route changes/recovery, not for every rendered frame. Local movement uses inexpensive 2D tests for the existing small crowd, without physics bodies or mesh raycasts.

`node tools/test.mjs market-crowd market-fixes` checks 10–15 minute simulations, all moving agents completing multiple circuits, distinct routes, speed variation, body separation, solid/reservation avoidance, the source market fixtures and pickup/seller progression. Render snapshots inspect the actual open plaza over different moments. Actual Meta Quest performance and perceived crowd naturalness still require hardware playtesting.
