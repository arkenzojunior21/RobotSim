import { useState } from "react"
export function Guide({ soccer = false, launch }: { soccer?: boolean; launch?: () => void }) {
  const [step, set] = useState(0)
  const mobile = matchMedia("(pointer: coarse)").matches
  const steps = [
    [
      "Pilih lawan",
      soccer
        ? "Pilih Solo dan 1 vs 1 untuk latihan. Di 2 vs 2, rekan bot membantu menjaga gawang."
        : "Pilih Latihan agar lawan diam. Pakai robot 3 kg dan arena 150 cm agar leluasa.",
    ],
    [
      "Kenali kendali",
      mobile
        ? "Putar HP mendatar. Stik kiri untuk gas, kanan untuk belok. Sentuh Boost saat jalur sudah lurus."
        : "W/S untuk maju dan mundur, A/D untuk belok. Dengan stik Analog, gas di kiri dan belok di kanan.",
    ],
    [
      soccer ? "Tendang bola" : "Menang satu ronde",
      soccer
        ? "Robot mulai membelakangi bola. Putar ke tengah, dekati bola sampai di depan, lalu tekan " +
          (mobile ? "Tendang." : "Spasi atau kotak.")
        : "Arahkan blade ke sisi lawan. Dorong sampai ia menyentuh lantai di luar ring, lalu segera mundur.",
    ],
  ]
  return (
    <section className="rs guide">
      <small>LANGKAH {step + 1} / 3</small>
      <h3>{steps[step][0]}</h3>
      <p>{steps[step][1]}</p>
      {launch && step === 2 && (
        <button className="primary" onClick={launch}>
          Coba latihan 5 detik
        </button>
      )}
      <progress max="3" value={step + 1} />
      <div className="rs-grid">
        <button disabled={!step} onClick={() => set(step - 1)}>
          Kembali
        </button>
        <button onClick={() => set((step + 1) % 3)}>{step === 2 ? "Ulangi" : "Berikutnya →"}</button>
      </div>
    </section>
  )
}
