-- INO: new tariff (550 first km, 200 per km up to 5 km, then 170).
ALTER TABLE "InoSettings"
  ALTER COLUMN "minimumPrice" SET DEFAULT 550,
  ALTER COLUMN "pricePerKm" SET DEFAULT 200,
  ADD COLUMN "longDistanceKm" INTEGER NOT NULL DEFAULT 5,
  ADD COLUMN "longDistancePricePerKm" INTEGER NOT NULL DEFAULT 170;

UPDATE "InoSettings" SET "minimumPrice" = 550, "pricePerKm" = 200;
