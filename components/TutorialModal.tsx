import React, { useState } from 'react';
import { Icon } from './Icon';

interface TutorialModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const TutorialModal: React.FC<TutorialModalProps> = ({ isOpen, onClose }) => {
  const [step, setStep] = useState(0);

  if (!isOpen) return null;

  const steps = [
    {
      title: "Bem-vindo ao ArtSphere!",
      desc: "Sua nova casa para criar e compartilhar arte digital. Vamos fazer um tour rápido?",
      icon: "sparkles"
    },
    {
      title: "Ferramentas de Desenho",
      desc: "Use o menu lateral para escolher entre Lápis e Borracha. Ajuste o tamanho e a cor conforme sua necessidade.",
      icon: "palette"
    },
    {
      title: "Galeria & Privacidade",
      desc: "Ao salvar, você decide: torne sua obra Pública para todos verem ou Privada apenas para seus olhos.",
      icon: "lock"
    },
    {
      title: "IA Integrada",
      desc: "Sem criatividade para a legenda? Use nossa IA mágica para gerar uma descrição baseada no seu desenho!",
      icon: "sparkles"
    }
  ];

  const handleNext = () => {
    if (step < steps.length - 1) {
      setStep(step + 1);
    } else {
      onClose();
      setStep(0);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 backdrop-blur-sm">
      <div className="bg-surface border border-white/10 p-8 rounded-2xl max-w-md w-full shadow-2xl relative">
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 text-gray-400 hover:text-white"
        >
          <Icon name="x" />
        </button>

        <div className="flex flex-col items-center text-center space-y-6">
          <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center text-primary">
            <Icon name={steps[step].icon} size={32} />
          </div>
          
          <h2 className="text-2xl font-bold text-white">{steps[step].title}</h2>
          <p className="text-gray-300 leading-relaxed">{steps[step].desc}</p>
          
          <div className="flex items-center gap-2 mt-4">
            {steps.map((_, i) => (
              <div 
                key={i} 
                className={`h-2 rounded-full transition-all duration-300 ${i === step ? 'w-8 bg-primary' : 'w-2 bg-gray-600'}`}
              />
            ))}
          </div>

          <button
            onClick={handleNext}
            className="w-full bg-primary hover:bg-primary/90 text-white font-semibold py-3 px-6 rounded-xl transition-all"
          >
            {step === steps.length - 1 ? "Começar a Criar!" : "Próximo"}
          </button>
        </div>
      </div>
    </div>
  );
};