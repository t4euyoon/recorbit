

export function SystemMetricsCard({ children }: { children: React.ReactNode }) {
    
    
    return (
        <div>
            {/* 
              This component acts as a wrapper/header for system metrics chart.
              We can simply reuse existing MetricsChart logic inside it or wrap it.
            */}
             {children}
        </div>
    );
}
